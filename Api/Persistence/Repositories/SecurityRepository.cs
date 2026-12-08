using Api.Application.DTOs.Auth;
using Api.Domain.Entities;
using Api.Infrastructure.Authentication;
using Microsoft.AspNetCore.Identity;

namespace Api.Persistence.Repositories;

internal sealed class SecurityRepository(AppDbContext db)
{
    public Task<Guid?> RefreshOwnerAsync(byte[] hash, CancellationToken ct) =>
        db.RefreshSessions.Where(session => session.TokenHash == hash)
            .Select(session => (Guid?)session.UserId).SingleOrDefaultAsync(ct);

    public Task<RefreshSession?> RefreshByHashAsync(byte[] hash, CancellationToken ct) =>
        db.RefreshSessions.SingleOrDefaultAsync(session => session.TokenHash == hash, ct);

    public Task<Guid?> ChallengeOwnerAsync(byte[] hash, CancellationToken ct) =>
        db.MfaChallenges.Where(challenge => challenge.TokenHash == hash)
            .Select(challenge => (Guid?)challenge.UserId).SingleOrDefaultAsync(ct);

    public Task<MfaChallenge?> ChallengeByHashAsync(byte[] hash, CancellationToken ct) =>
        db.MfaChallenges.SingleOrDefaultAsync(challenge => challenge.TokenHash == hash, ct);

    public IQueryable<Role> RolesFor(Guid id) =>
        from membership in db.Set<IdentityUserRole<Guid>>().AsNoTracking()
        join role in db.Roles.AsNoTracking() on membership.RoleId equals role.Id
        where membership.UserId == id
        select role;

    public IQueryable<string> PermissionsFor(Guid id) =>
        RolesFor(id).SelectMany(role => role.Permissions).Select(link => link.Permission.Code).Distinct();

    public Task<bool> HasAdminPermissionAsync(Guid id, string permission, CancellationToken ct) =>
        db.Users.AnyAsync(user => user.Id == id && user.IsActive && user.EmailConfirmed &&
            RolesFor(id).Any(role => role.Name == SecurityDefaults.Admin) && PermissionsFor(id).Contains(permission), ct);

    public async Task<ProfileResponse?> ProfileAsync(Guid id, CancellationToken ct)
    {
        var user = await db.Users.AsNoTracking().Where(user => user.Id == id && user.IsActive && user.EmailConfirmed)
            .Select(user => new { user.Id, user.Email, user.FullName, user.TwoFactorEnabled }).SingleOrDefaultAsync(ct);
        if (user?.Email is not string email)
        {
            return null;
        }

        var roles = await RolesFor(id).OrderBy(role => role.Name).Select(role => role.Name ?? "").ToArrayAsync(ct);
        var permissions = await PermissionsFor(id).OrderBy(code => code).ToArrayAsync(ct);
        return new ProfileResponse(user.Id, email, user.FullName, roles, permissions, user.TwoFactorEnabled);
    }

    public Task<int> RevokeAsync(Guid userId, Guid? familyId, DateTimeOffset now, CancellationToken ct) =>
        db.RefreshSessions.Where(session => session.UserId == userId &&
                (familyId == null || session.FamilyId == familyId) && session.RevokedAt == null && session.ExpiresAt > now)
            .ExecuteUpdateAsync(set => set.SetProperty(session => session.RevokedAt, now), ct);

    public Task<int> InvalidateChallengesAsync(Guid userId, DateTimeOffset now, CancellationToken ct) =>
        db.MfaChallenges.Where(challenge => challenge.UserId == userId && challenge.ConsumedAt == null && challenge.ExpiresAt > now)
            .ExecuteUpdateAsync(set => set.SetProperty(challenge => challenge.ConsumedAt, now), ct);
}
