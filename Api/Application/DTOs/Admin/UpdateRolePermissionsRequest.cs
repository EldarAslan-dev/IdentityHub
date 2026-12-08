using System.ComponentModel.DataAnnotations;

namespace Api.Application.DTOs.Admin;

public sealed record UpdateRolePermissionsRequest([Required, MaxLength(4)] string[] PermissionCodes,
    [Required, MinLength(8), MaxLength(8)] byte[] Version);
