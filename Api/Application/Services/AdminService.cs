using Api.Application.Common;
using Api.Application.DTOs.Admin;
using Api.Application.Services.Interfaces;
using Api.Domain.Entities;
using Api.Infrastructure.Authentication;
using Api.Persistence;
using Api.Persistence.Repositories;
using Microsoft.AspNetCore.Identity;

namespace Api.Application.Services;

internal sealed class AdminService(AppDbContext db, AdminRepository queries, SecurityRepository security,
    UserManager<User> users, SecurityTransactions transactions, SecurityAudit audit, TimeProvider clock) : IAdminService
{
    public Task<PageResponse<AdminUserResponse>> UsersAsync(AdminUsersQuery query, CancellationToken ct) =>
        queries.UsersAsync(query, ct);

    public async Task<Result<AdminUserResponse>> UpdateUserRolesAsync(Guid actor, Guid target, UpdateUserRolesRequest request,
        CancellationToken ct)
    {
        var desired = request.Roles.ToHashSet(StringComparer.Ordinal);
        if (desired.Count != request.Roles.Length ||
            desired.Any(role => role is not (SecurityDefaults.Admin or SecurityDefaults.Member)))
        {
            return Result<AdminUserResponse>.Fail(400, "Use distinct Member or Admin roles.");
        }

        await using var transaction = await transactions.BeginAsync(null, ct);
        if (!await security.HasAdminPermissionAsync(actor, SecurityPolicies.UsersManage, ct))
        {
            return Result<AdminUserResponse>.Fail(403);
        }

        var user = await users.FindByIdAsync(target.ToString("D"));
        if (user is null)
        {
            return Result<AdminUserResponse>.Fail(404);
        }

        if (!user.Version.AsSpan().SequenceEqual(request.Version))
        {
            return Result<AdminUserResponse>.Fail(409, "The account version has changed.");
        }

        var current = await users.GetRolesAsync(user);
        if (desired.Contains(SecurityDefaults.Admin) && !current.Contains(SecurityDefaults.Admin))
        {
            return Result<AdminUserResponse>.Fail(422, "Admin accounts can only be provisioned by the seed.");
        }

        if (user.IsActive && user.EmailConfirmed && current.Contains(SecurityDefaults.Admin) &&
            !desired.Contains(SecurityDefaults.Admin) && !await queries.OtherActiveAdminAsync(target, ct))
        {
            return Result<AdminUserResponse>.Fail(409, "Cannot demote the last active administrator.");
        }

        var removed = current.Except(desired, StringComparer.Ordinal).ToArray();
        var added = desired.Except(current, StringComparer.Ordinal).ToArray();
        if (removed.Length != 0 || added.Length != 0)
        {
            if (removed.Length != 0)
            {
                AuthService.RequireSuccess(await users.RemoveFromRolesAsync(user, removed));
            }

            if (added.Length != 0)
            {
                AuthService.RequireSuccess(await users.AddToRolesAsync(user, added));
            }

            var now = clock.GetUtcNow();
            await security.RevokeAsync(target, null, now, ct);
            await security.InvalidateChallengesAsync(target, now, ct);
            audit.Add("admin.user.roles", actor, target);
            await db.SaveChangesAsync(ct);
        }

        var response = await queries.UserAsync(target, ct);
        await transaction.CommitAsync(ct);
        return Result<AdminUserResponse>.Ok(response);
    }

    public Task<AdminRoleResponse[]> RolesAsync(CancellationToken ct) => queries.RolesAsync(ct);

    public async Task<Result<AdminRoleResponse>> RoleAsync(Guid id, CancellationToken ct) =>
        await queries.RoleAsync(id, ct) is { } response
            ? Result<AdminRoleResponse>.Ok(response) : Result<AdminRoleResponse>.Fail(404);

    public async Task<Result<AdminRoleResponse>> UpdatePermissionsAsync(Guid actor, Guid id,
        UpdateRolePermissionsRequest request, CancellationToken ct)
    {
        var codes = request.PermissionCodes.ToHashSet(StringComparer.Ordinal);
        if (codes.Count != request.PermissionCodes.Length ||
            codes.Any(code => !SecurityPolicies.AdminPermissions.Contains(code, StringComparer.Ordinal)))
        {
            return Result<AdminRoleResponse>.Fail(400, "Use distinct, known permission codes.");
        }

        await using var transaction = await transactions.BeginAsync(null, ct);
        if (!await security.HasAdminPermissionAsync(actor, SecurityPolicies.RolesManage, ct))
        {
            return Result<AdminRoleResponse>.Fail(403);
        }

        var role = await queries.TrackedRoleAsync(id, ct);
        if (role is null)
        {
            return Result<AdminRoleResponse>.Fail(404);
        }

        if (!role.Version.AsSpan().SequenceEqual(request.Version))
        {
            return Result<AdminRoleResponse>.Fail(409, "The role version has changed.");
        }

        if (role.Name == SecurityDefaults.Admin &&
            (!codes.Contains(SecurityPolicies.UsersManage) || !codes.Contains(SecurityPolicies.RolesManage)))
        {
            return Result<AdminRoleResponse>.Fail(409, "The Admin role must retain user and role management.");
        }

        var desired = (await queries.PermissionsAsync(request.PermissionCodes, ct))
            .Select(permission => permission.Id).ToHashSet();
        var current = role.Permissions.Select(link => link.PermissionId).ToHashSet();
        if (!desired.SetEquals(current))
        {
            foreach (var link in role.Permissions.Where(link => !desired.Contains(link.PermissionId)).ToArray())
            {
                db.RolePermissions.Remove(link);
            }

            foreach (var permissionId in desired.Except(current))
            {
                db.RolePermissions.Add(new RolePermission { RoleId = id, PermissionId = permissionId });
            }

            role.ConcurrencyStamp = Guid.NewGuid().ToString("N");
            var now = clock.GetUtcNow();
            await queries.RevokeRoleSessionsAsync(id, now, ct);
            await queries.InvalidateRoleChallengesAsync(id, now, ct);
            audit.Add("admin.role.permissions", actor, id);
            await db.SaveChangesAsync(ct);
        }

        var response = await queries.RoleAsync(id, ct)
            ?? throw new InvalidOperationException("Role disappeared during its update.");
        await transaction.CommitAsync(ct);
        return Result<AdminRoleResponse>.Ok(response);
    }

    public async Task<Result<PageResponse<AuditResponse>>> AuditAsync(AuditQuery query, CancellationToken ct)
    {
        var to = (query.To ?? clock.GetUtcNow()).ToUniversalTime();
        var from = query.From?.ToUniversalTime() ??
            (to >= DateTimeOffset.MinValue.AddDays(30) ? to.AddDays(-30) : DateTimeOffset.MinValue);
        if (to <= from || to - from > TimeSpan.FromDays(366))
        {
            return Result<PageResponse<AuditResponse>>.Fail(400, "Specify an increasing interval of up to 366 days.");
        }

        return Result<PageResponse<AuditResponse>>.Ok(await queries.AuditAsync(query, from, to, ct));
    }
}
