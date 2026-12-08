using System.Linq.Expressions;
using Api.Application.Common;
using Api.Application.DTOs.Admin;
using Api.Domain.Entities;
using Api.Infrastructure.Authentication;
using Microsoft.AspNetCore.Identity;

namespace Api.Persistence.Repositories;

internal sealed class AdminRepository(AppDbContext db)
{
    private static readonly Expression<Func<Role, AdminRoleResponse>> ProjectRole = role =>
        new AdminRoleResponse(role.Id, role.Name ?? "", role.Permissions.OrderBy(link => link.Permission.Code)
            .Select(link => link.Permission.Code).ToArray(), role.Version);

    public async Task<PageResponse<AdminUserResponse>> UsersAsync(AdminUsersQuery query, CancellationToken ct)
    {
        var source = db.Users.AsNoTracking();
        if (query.Search?.Trim() is { Length: > 0 } search)
        {
            source = source.Where(user => user.FullName.Contains(search) ||
                (user.Email != null && user.Email.Contains(search)));
        }

        var total = await source.CountAsync(ct);
        var items = await ProjectUsers(source.OrderByDescending(user => user.CreatedAt).ThenByDescending(user => user.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)).ToArrayAsync(ct);
        return new(items, query.Page, query.PageSize, total);
    }

    public Task<AdminUserResponse> UserAsync(Guid id, CancellationToken ct) =>
        ProjectUsers(db.Users.AsNoTracking().Where(user => user.Id == id)).SingleAsync(ct);

    public Task<AdminRoleResponse[]> RolesAsync(CancellationToken ct) =>
        db.Roles.AsNoTracking().OrderBy(role => role.Name).Take(2).Select(ProjectRole).ToArrayAsync(ct);

    public Task<AdminRoleResponse?> RoleAsync(Guid id, CancellationToken ct) =>
        db.Roles.AsNoTracking().Where(role => role.Id == id).Select(ProjectRole).SingleOrDefaultAsync(ct);

    public Task<Role?> TrackedRoleAsync(Guid id, CancellationToken ct) =>
        db.Roles.Include(role => role.Permissions).SingleOrDefaultAsync(role => role.Id == id, ct);

    public Task<Permission[]> PermissionsAsync(string[] codes, CancellationToken ct) =>
        db.Permissions.Where(permission => codes.Contains(permission.Code)).ToArrayAsync(ct);

    public Task<bool> OtherActiveAdminAsync(Guid id, CancellationToken ct) =>
        (from user in db.Users
         join membership in db.Set<IdentityUserRole<Guid>>() on user.Id equals membership.UserId
         join role in db.Roles on membership.RoleId equals role.Id
         where user.Id != id && user.IsActive && user.EmailConfirmed && role.Name == SecurityDefaults.Admin
         select user.Id).AnyAsync(ct);

    public Task<int> RevokeRoleSessionsAsync(Guid roleId, DateTimeOffset now, CancellationToken ct) =>
        db.RefreshSessions.Where(session => session.RevokedAt == null && session.ExpiresAt > now &&
                db.Set<IdentityUserRole<Guid>>().Any(link => link.RoleId == roleId && link.UserId == session.UserId))
            .ExecuteUpdateAsync(set => set.SetProperty(session => session.RevokedAt, now), ct);

    public Task<int> InvalidateRoleChallengesAsync(Guid roleId, DateTimeOffset now, CancellationToken ct) =>
        db.MfaChallenges.Where(challenge => challenge.ConsumedAt == null && challenge.ExpiresAt > now &&
                db.Set<IdentityUserRole<Guid>>().Any(link => link.RoleId == roleId && link.UserId == challenge.UserId))
            .ExecuteUpdateAsync(set => set.SetProperty(challenge => challenge.ConsumedAt, now), ct);

    public async Task<PageResponse<AuditResponse>> AuditAsync(AuditQuery query, DateTimeOffset from, DateTimeOffset to,
        CancellationToken ct)
    {
        var source = db.AuditEvents.AsNoTracking().Where(entry => entry.CreatedAt >= from && entry.CreatedAt < to);
        if (query.Action?.Trim() is { Length: > 0 } action)
        {
            source = source.Where(entry => entry.Action == action);
        }

        var total = await source.CountAsync(ct);
        var items = await source.OrderByDescending(entry => entry.CreatedAt).ThenByDescending(entry => entry.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
            .Select(entry => new AuditResponse(entry.Id, entry.ActorId, entry.TargetId, entry.Action,
                entry.Outcome, entry.CreatedAt, entry.CorrelationId)).ToArrayAsync(ct);
        return new(items, query.Page, query.PageSize, total);
    }

    private IQueryable<AdminUserResponse> ProjectUsers(IQueryable<User> source) =>
        source.Select(user => new AdminUserResponse(user.Id, user.Email ?? "", user.FullName, user.IsActive,
            user.EmailConfirmed, user.CreatedAt, (from membership in db.Set<IdentityUserRole<Guid>>()
                join role in db.Roles on membership.RoleId equals role.Id
                where membership.UserId == user.Id
                orderby role.Name
                select role.Name ?? "").ToArray(), user.Version));
}
