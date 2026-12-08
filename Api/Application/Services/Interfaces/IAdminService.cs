using Api.Application.Common;
using Api.Application.DTOs.Admin;

namespace Api.Application.Services.Interfaces;

public interface IAdminService
{
    Task<PageResponse<AdminUserResponse>> UsersAsync(AdminUsersQuery query, CancellationToken ct);
    Task<Result<AdminUserResponse>> UpdateUserRolesAsync(Guid actor, Guid target, UpdateUserRolesRequest request,
        CancellationToken ct);
    Task<AdminRoleResponse[]> RolesAsync(CancellationToken ct);
    Task<Result<AdminRoleResponse>> RoleAsync(Guid id, CancellationToken ct);
    Task<Result<AdminRoleResponse>> UpdatePermissionsAsync(Guid actor, Guid id, UpdateRolePermissionsRequest request,
        CancellationToken ct);
    Task<Result<PageResponse<AuditResponse>>> AuditAsync(AuditQuery query, CancellationToken ct);
}
