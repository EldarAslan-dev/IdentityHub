using Api.Application.Common;
using Api.Application.DTOs.Auth;
using Api.Application.Services;
using Api.Application.Services.Interfaces;
using Api.Domain.Entities;
using Api.Persistence;
using Api.Persistence.Repositories;
using Microsoft.AspNetCore.Identity;

namespace Api.Infrastructure.Authentication;

internal sealed class MfaChallengeService(AppDbContext db, SecurityRepository repository, SecurityTransactions transactions,
    UserManager<User> users, RefreshSessionService sessions, SecurityAudit audit, TimeProvider clock) : IMfaChallengeService
{
    public async Task<string> CreateAsync(Guid userId, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        await repository.InvalidateChallengesAsync(userId, now, ct);
        var token = TokenService.NewOpaqueToken();
        db.MfaChallenges.Add(new MfaChallenge
        {
            UserId = userId,
            TokenHash = TokenService.HashOpaqueToken(token) ?? throw new InvalidOperationException("Invalid generated token."),
            CreatedAt = now,
            ExpiresAt = now.Add(SecurityDefaults.ChallengeLifetime)
        });
        return token;
    }

    public async Task<Result<AuthGrant>> CompleteAsync(MfaChallengeRequest request, string device, CancellationToken ct)
    {
        var hash = TokenService.HashOpaqueToken(request.ChallengeToken);
        if (hash is null || await repository.ChallengeOwnerAsync(hash, ct) is not Guid userId)
        {
            return Result<AuthGrant>.Fail(401);
        }

        await using var transaction = await transactions.BeginAsync(userId, ct);
        var challenge = await repository.ChallengeByHashAsync(hash, ct);
        var now = clock.GetUtcNow();
        if (challenge is null || challenge.ConsumedAt is not null || challenge.ExpiresAt <= now ||
            challenge.Attempts >= SecurityDefaults.MaxAttempts)
        {
            return Result<AuthGrant>.Fail(401);
        }

        var user = await db.Users.SingleAsync(user => user.Id == userId, ct);
        if (!user.IsActive || !user.EmailConfirmed || !user.TwoFactorEnabled)
        {
            return Result<AuthGrant>.Fail(401);
        }

        if (await users.IsLockedOutAsync(user))
        {
            return Result<AuthGrant>.Fail(429);
        }

        var valid = request.IsRecoveryCode
            ? (await users.RedeemTwoFactorRecoveryCodeAsync(user, request.Code.Trim().ToUpperInvariant())).Succeeded
            : await AcceptTotpAsync(user, request.Code);
        if (!valid)
        {
            challenge.Attempts++;
            AuthService.RequireSuccess(await users.AccessFailedAsync(user));
            audit.Add("mfa.challenge", userId, userId, false);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return Result<AuthGrant>.Fail(await users.IsLockedOutAsync(user) ? 429 : 401);
        }

        challenge.ConsumedAt = now;
        AuthService.RequireSuccess(await users.ResetAccessFailedCountAsync(user));
        var grant = await sessions.IssueAsync(user, device, ct);
        audit.Add("mfa.challenge", userId, userId);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Result<AuthGrant>.Ok(grant);
    }

    public async Task<bool> AcceptTotpAsync(User user, string code)
    {
        var key = await users.GetAuthenticatorKeyAsync(user);
        if (string.IsNullOrEmpty(key) || Totp.Verify(key, code, clock.GetUtcNow(), user.LastTotpStep) is not long step)
        {
            return false;
        }

        user.LastTotpStep = step;
        return true;
    }
}
