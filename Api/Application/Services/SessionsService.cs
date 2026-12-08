using Api.Application.Common;
using Api.Application.DTOs.Auth;
using Api.Application.DTOs.Sessions;
using Api.Application.Services.Interfaces;
using Api.Persistence;
using Api.Persistence.Repositories;

namespace Api.Application.Services;

internal sealed class SessionsService(AppDbContext db, SessionRepository queries, SecurityRepository security,
    SecurityTransactions transactions, SecurityAudit audit, TimeProvider clock) : ISessionsService
{
    public async Task<Result<ProfileResponse>> ProfileAsync(Guid owner, CancellationToken ct) =>
        await security.ProfileAsync(owner, ct) is { } profile
            ? Result<ProfileResponse>.Ok(profile) : Result<ProfileResponse>.Fail(401);

    public Task<SessionResponse[]> ListAsync(Guid owner, Guid? current, CancellationToken ct) =>
        queries.ListAsync(owner, current, clock.GetUtcNow(), ct);

    public async Task<Result<bool>> RevokeAsync(Guid owner, Guid sessionId, CancellationToken ct)
    {
        await using var transaction = await transactions.BeginAsync(owner, ct);
        if (await queries.FindFamilyAsync(owner, sessionId, ct) is not Guid family)
        {
            return Result<bool>.Fail(404);
        }

        if (await security.RevokeAsync(owner, family, clock.GetUtcNow(), ct) > 0)
        {
            audit.Add("session.revoke", owner, owner);
            await db.SaveChangesAsync(ct);
        }

        await transaction.CommitAsync(ct);
        return Result<bool>.Ok(true, 204);
    }
}
