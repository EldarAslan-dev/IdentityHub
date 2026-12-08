using Api.Application.DTOs.Sessions;

namespace Api.Persistence.Repositories;

internal sealed class SessionRepository(AppDbContext db)
{
    private const int ListLimit = 100;

    public Task<SessionResponse[]> ListAsync(Guid owner, Guid? current, DateTimeOffset now, CancellationToken ct) =>
        db.RefreshSessions.AsNoTracking().Where(session => session.UserId == owner &&
                session.ConsumedAt == null && session.RevokedAt == null && session.ExpiresAt > now)
            .OrderByDescending(session => session.FamilyId == current)
            .ThenByDescending(session => session.CreatedAt).ThenByDescending(session => session.Id)
            .Take(ListLimit).Select(session => new SessionResponse(session.Id, session.CreatedAt, session.ExpiresAt,
                session.UserAgentLabel, session.FamilyId == current)).ToArrayAsync(ct);

    public Task<Guid?> FindFamilyAsync(Guid owner, Guid id, CancellationToken ct) =>
        db.RefreshSessions.Where(session => session.Id == id && session.UserId == owner)
            .Select(session => (Guid?)session.FamilyId).SingleOrDefaultAsync(ct);
}
