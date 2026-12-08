using Api.Application.Common;
using Api.Application.Services;
using Api.Application.Services.Interfaces;
using Api.Domain.Entities;
using Api.Persistence;
using Api.Persistence.Repositories;

namespace Api.Infrastructure.Authentication;

internal sealed class RefreshSessionService(AppDbContext db, SecurityRepository repository,
    SecurityTransactions transactions, TokenService tokens, SecurityAudit audit, TimeProvider clock) : IRefreshSessionService
{
    public async Task<AuthGrant> IssueAsync(User user, string device, CancellationToken ct,
        RefreshSession? previous = null, DateTimeOffset? rotationTime = null)
    {
        var profile = await repository.ProfileAsync(user.Id, ct)
            ?? throw new InvalidOperationException("Cannot issue a session for an unavailable user.");
        var token = TokenService.NewOpaqueToken();
        var now = rotationTime ?? clock.GetUtcNow();
        var session = new RefreshSession
        {
            UserId = user.Id,
            FamilyId = previous?.FamilyId ?? Guid.NewGuid(),
            TokenHash = TokenService.HashOpaqueToken(token) ?? throw new InvalidOperationException("Invalid generated token."),
            CreatedAt = now,
            ExpiresAt = previous?.ExpiresAt ?? now.Add(SecurityDefaults.SessionLifetime),
            UserAgentLabel = string.IsNullOrWhiteSpace(device) ? "Unknown device" : device[..Math.Min(device.Length, 150)]
        };
        db.RefreshSessions.Add(session);
        if (previous is not null)
        {
            previous.ConsumedAt = now;
            previous.ReplacedById = session.Id;
        }

        return new AuthGrant(tokens.Issue(profile, session.FamilyId), token, session.ExpiresAt);
    }

    public async Task<Result<AuthGrant>> RotateAsync(string? token, string device, CancellationToken ct)
    {
        var hash = TokenService.HashOpaqueToken(token);
        if (hash is null || await repository.RefreshOwnerAsync(hash, ct) is not Guid owner)
        {
            return Result<AuthGrant>.Fail(401);
        }

        await using var transaction = await transactions.BeginAsync(owner, ct);
        var previous = await repository.RefreshByHashAsync(hash, ct);
        var now = clock.GetUtcNow();
        if (previous is null || previous.ExpiresAt <= now || previous.RevokedAt is not null)
        {
            return Result<AuthGrant>.Fail(401);
        }

        if (previous.ConsumedAt is not null)
        {
            await repository.RevokeAsync(owner, previous.FamilyId, now, ct);
            audit.Add("refresh.reuse", owner, owner, false);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return Result<AuthGrant>.Fail(401);
        }

        var user = await db.Users.SingleOrDefaultAsync(user => user.Id == owner && user.IsActive && user.EmailConfirmed, ct);
        if (user is null)
        {
            return Result<AuthGrant>.Fail(401);
        }

        var grant = await IssueAsync(user, device, ct, previous, now);
        audit.Add("refresh.rotate", owner, owner);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Result<AuthGrant>.Ok(grant);
    }

    public async Task LogoutAsync(string? token, CancellationToken ct)
    {
        var hash = TokenService.HashOpaqueToken(token);
        if (hash is null || await repository.RefreshOwnerAsync(hash, ct) is not Guid owner)
        {
            return;
        }

        await using var transaction = await transactions.BeginAsync(owner, ct);
        var session = await repository.RefreshByHashAsync(hash, ct);
        if (session is not null && await repository.RevokeAsync(owner, session.FamilyId, clock.GetUtcNow(), ct) > 0)
        {
            audit.Add("auth.logout", owner, owner);
            await db.SaveChangesAsync(ct);
        }

        await transaction.CommitAsync(ct);
    }
}
