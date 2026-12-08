using Api.Application.Common;
using Api.Application.DTOs.Auth;
using Api.Application.Services.Interfaces;
using Api.Domain.Entities;
using Api.Infrastructure.Authentication;
using Api.Persistence;
using Api.Persistence.Repositories;
using Microsoft.AspNetCore.Identity;

namespace Api.Application.Services;

internal sealed class MfaService(AppDbContext db, SecurityRepository repository, SecurityTransactions transactions,
    UserManager<User> users, MfaChallengeService challenges, SecurityAudit audit, TimeProvider clock) : IMfaService
{
    private const int RecoveryCodeCount = 10;
    private const string Issuer = "IdentityHub";

    public async Task<Result<MfaSetupResponse>> SetupAsync(Guid id, MfaSetupRequest request, CancellationToken ct)
    {
        await using var transaction = await transactions.BeginAsync(id, ct);
        var user = await FindAsync(id, ct);
        if (user is null)
        {
            return Result<MfaSetupResponse>.Fail(401);
        }

        if (await users.IsLockedOutAsync(user))
        {
            return Result<MfaSetupResponse>.Fail(429);
        }

        if (!await users.CheckPasswordAsync(user, request.Password))
        {
            var status = await RecordFailureAsync(user, "mfa.setup", ct);
            await transaction.CommitAsync(ct);
            return Result<MfaSetupResponse>.Fail(status);
        }

        if (user.TwoFactorEnabled)
        {
            return Result<MfaSetupResponse>.Fail(409, "MFA is already enabled.");
        }

        user.LastTotpStep = null;
        AuthService.RequireSuccess(await users.ResetAuthenticatorKeyAsync(user));
        var key = await users.GetAuthenticatorKeyAsync(user)
            ?? throw new InvalidOperationException("Missing generated authenticator key.");
        var account = Uri.EscapeDataString(user.Email ?? user.Id.ToString("D"));
        var uri = $"otpauth://totp/{Issuer}:{account}?secret={key}&issuer={Issuer}&algorithm=SHA1&digits=6&period=30";
        audit.Add("mfa.setup", id, id);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Result<MfaSetupResponse>.Ok(new(key, uri));
    }

    public async Task<Result<MfaConfirmResponse>> ConfirmAsync(Guid id, MfaConfirmRequest request, CancellationToken ct)
    {
        await using var transaction = await transactions.BeginAsync(id, ct);
        var user = await FindAsync(id, ct);
        if (user is null)
        {
            return Result<MfaConfirmResponse>.Fail(401);
        }

        if (await users.IsLockedOutAsync(user))
        {
            return Result<MfaConfirmResponse>.Fail(429);
        }

        if (user.TwoFactorEnabled)
        {
            return Result<MfaConfirmResponse>.Fail(409, "MFA is already enabled.");
        }

        if (!await challenges.AcceptTotpAsync(user, request.Code))
        {
            var status = await RecordFailureAsync(user, "mfa.confirm", ct);
            await transaction.CommitAsync(ct);
            return Result<MfaConfirmResponse>.Fail(status);
        }

        AuthService.RequireSuccess(await users.SetTwoFactorEnabledAsync(user, true));
        AuthService.RequireSuccess(await users.ResetAccessFailedCountAsync(user));
        var codes = await users.GenerateNewTwoFactorRecoveryCodesAsync(user, RecoveryCodeCount)
            ?? throw new InvalidOperationException("Recovery code creation failed.");
        await RevokeAsync(user.Id, ct);
        audit.Add("mfa.confirm", id, id);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Result<MfaConfirmResponse>.Ok(new(codes.ToArray()));
    }

    public async Task<Result<bool>> DisableAsync(Guid id, MfaDisableRequest request, CancellationToken ct)
    {
        await using var transaction = await transactions.BeginAsync(id, ct);
        var user = await FindAsync(id, ct);
        if (user is null)
        {
            return Result<bool>.Fail(401);
        }

        if (await users.IsLockedOutAsync(user))
        {
            return Result<bool>.Fail(429);
        }

        if (!user.TwoFactorEnabled)
        {
            return Result<bool>.Fail(409, "MFA is not enabled.");
        }

        if (!await users.CheckPasswordAsync(user, request.Password) || !await challenges.AcceptTotpAsync(user, request.Code))
        {
            var status = await RecordFailureAsync(user, "mfa.disable", ct);
            await transaction.CommitAsync(ct);
            return Result<bool>.Fail(status);
        }

        AuthService.RequireSuccess(await users.SetTwoFactorEnabledAsync(user, false));
        user.LastTotpStep = null;
        AuthService.RequireSuccess(await users.ResetAuthenticatorKeyAsync(user));
        await users.GenerateNewTwoFactorRecoveryCodesAsync(user, 0);
        AuthService.RequireSuccess(await users.ResetAccessFailedCountAsync(user));
        await RevokeAsync(id, ct);
        audit.Add("mfa.disable", id, id);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Result<bool>.Ok(true, 204);
    }

    private Task<User?> FindAsync(Guid id, CancellationToken ct) =>
        db.Users.SingleOrDefaultAsync(user => user.Id == id && user.IsActive && user.EmailConfirmed, ct);

    private async Task<int> RecordFailureAsync(User user, string action, CancellationToken ct)
    {
        AuthService.RequireSuccess(await users.AccessFailedAsync(user));
        audit.Add(action, user.Id, user.Id, false);
        await db.SaveChangesAsync(ct);
        return await users.IsLockedOutAsync(user) ? 429 : 401;
    }

    private async Task RevokeAsync(Guid id, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        await repository.RevokeAsync(id, null, now, ct);
        await repository.InvalidateChallengesAsync(id, now, ct);
    }
}
