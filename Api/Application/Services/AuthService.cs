using System.ComponentModel.DataAnnotations;
using Api.Application.Common;
using Api.Application.DTOs.Auth;
using Api.Application.Services.Interfaces;
using Api.Domain.Entities;
using Api.Infrastructure.Authentication;
using Api.Infrastructure.Mail;
using Api.Persistence;
using Api.Persistence.Repositories;
using Microsoft.AspNetCore.Identity;

namespace Api.Application.Services;

internal sealed class AuthService(AppDbContext db, UserManager<User> users, SecurityTransactions transactions,
    SecurityRepository repository, RefreshSessionService sessions, MfaChallengeService challenges, SecurityAudit audit,
    LocalMailSink mail, IWebHostEnvironment environment, TimeProvider clock, DummyPassword dummy) : IAuthService
{
    private static readonly EmailAddressAttribute EmailFormat = new();

    public async Task<Result<RegisterResponse>> RegisterAsync(RegisterRequest request, CancellationToken ct)
    {
        var email = request.Email.Trim();
        if (!EmailFormat.IsValid(email) || string.IsNullOrWhiteSpace(request.FullName))
        {
            return Result<RegisterResponse>.Fail(400, "A full name and valid email are required.");
        }

        if (!environment.IsDevelopment())
        {
            return Result<RegisterResponse>.Fail(503, "Verification delivery is unavailable.");
        }

        var user = new User { Id = Guid.NewGuid(), UserName = email, Email = email,
            FullName = request.FullName.Trim(), CreatedAt = clock.GetUtcNow() };
        await using var transaction = await transactions.BeginAsync(user.Id, ct);
        try
        {
            var created = await users.CreateAsync(user, request.Password);
            if (!created.Succeeded)
            {
                return created.Errors.Any(error => error.Code is "DuplicateEmail" or "DuplicateUserName")
                    ? Result<RegisterResponse>.Fail(409)
                    : Result<RegisterResponse>.Fail(400, "The account did not meet registration requirements.");
            }

            RequireSuccess(await users.AddToRoleAsync(user, SecurityDefaults.Member));
            var token = await users.GenerateEmailConfirmationTokenAsync(user);
            audit.Add("auth.register", user.Id, user.Id);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            mail.Deliver(user.Id, "verify-email", token);
            return Result<RegisterResponse>.Ok(new(user.Id, email, true), 201);
        }
        catch (DbUpdateException exception) when (SqlConflicts.IsDuplicateAccount(exception))
        {
            return Result<RegisterResponse>.Fail(409);
        }
    }

    public async Task<Result<AuthGrant>> LoginAsync(LoginRequest request, string device, CancellationToken ct)
    {
        var id = await FindIdAsync(request.Email, ct);
        if (id is not Guid userId)
        {
            dummy.Verify(request.Password);
            return Result<AuthGrant>.Fail(401);
        }

        await using var transaction = await transactions.BeginAsync(userId, ct);
        var user = await db.Users.SingleAsync(user => user.Id == userId, ct);
        if (await users.IsLockedOutAsync(user))
        {
            return Result<AuthGrant>.Fail(429);
        }

        var valid = await users.CheckPasswordAsync(user, request.Password);
        if (!valid || !user.IsActive || !user.EmailConfirmed)
        {
            if (!valid && user.IsActive)
            {
                RequireSuccess(await users.AccessFailedAsync(user));
            }

            audit.Add("auth.login", user.Id, user.Id, false);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return Result<AuthGrant>.Fail(await users.IsLockedOutAsync(user) ? 429 : 401);
        }

        if (!user.TwoFactorEnabled)
        {
            RequireSuccess(await users.ResetAccessFailedCountAsync(user));
        }
        var grant = user.TwoFactorEnabled
            ? new AuthGrant(null, ChallengeToken: await challenges.CreateAsync(user.Id, ct))
            : await sessions.IssueAsync(user, device, ct);
        audit.Add(user.TwoFactorEnabled ? "mfa.challenge.issue" : "auth.login", user.Id, user.Id);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Result<AuthGrant>.Ok(grant);
    }

    public async Task<Result<bool>> VerifyAsync(VerifyEmailRequest request, CancellationToken ct)
    {
        await using var transaction = await transactions.BeginAsync(request.UserId, ct);
        var user = await users.FindByIdAsync(request.UserId.ToString("D"));
        if (user is null || !user.IsActive ||
            !await users.VerifyUserTokenAsync(user, users.Options.Tokens.EmailConfirmationTokenProvider, "EmailConfirmation", request.Token))
        {
            return Result<bool>.Fail(400, "Invalid or expired verification token.");
        }

        if (!user.EmailConfirmed)
        {
            RequireSuccess(await users.ConfirmEmailAsync(user, request.Token));
            audit.Add("auth.verify", user.Id, user.Id);
            await db.SaveChangesAsync(ct);
        }

        await transaction.CommitAsync(ct);
        return Result<bool>.Ok(true, 204);
    }

    public async Task ForgotAsync(ForgotPasswordRequest request, CancellationToken ct)
    {
        if (!environment.IsDevelopment())
        {
            return;
        }

        var normalized = users.NormalizeEmail(request.Email.Trim());
        var user = await db.Users.AsNoTracking().SingleOrDefaultAsync(candidate => candidate.NormalizedEmail == normalized &&
            candidate.IsActive && candidate.EmailConfirmed, ct);
        if (user is not null)
        {
            mail.Deliver(user.Id, "reset-password", await users.GeneratePasswordResetTokenAsync(user));
        }
    }

    public async Task<Result<bool>> ResetAsync(ResetPasswordRequest request, CancellationToken ct)
    {
        await using var transaction = await transactions.BeginAsync(request.UserId, ct);
        var user = await users.FindByIdAsync(request.UserId.ToString("D"));
        if (user is null || !user.IsActive || !user.EmailConfirmed ||
            !(await users.ResetPasswordAsync(user, request.Token, request.NewPassword)).Succeeded)
        {
            return Result<bool>.Fail(400, "Invalid or expired reset token, or password rejected.");
        }

        RequireSuccess(await users.ResetAccessFailedCountAsync(user));
        RequireSuccess(await users.SetLockoutEndDateAsync(user, null));
        var now = clock.GetUtcNow();
        await repository.RevokeAsync(user.Id, null, now, ct);
        await repository.InvalidateChallengesAsync(user.Id, now, ct);
        audit.Add("auth.reset", user.Id, user.Id);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Result<bool>.Ok(true, 204);
    }

    private Task<Guid?> FindIdAsync(string email, CancellationToken ct)
    {
        var normalized = users.NormalizeEmail(email.Trim());
        return db.Users.Where(user => user.NormalizedEmail == normalized).Select(user => (Guid?)user.Id).SingleOrDefaultAsync(ct);
    }

    internal static void RequireSuccess(IdentityResult result)
    {
        if (!result.Succeeded)
        {
            throw new InvalidOperationException("An internal Identity update failed.");
        }
    }
}
