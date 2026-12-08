using System.ComponentModel.DataAnnotations;

namespace Api.Application.DTOs.Admin;

public sealed record UpdateUserRolesRequest([Required, MinLength(1), MaxLength(2)] string[] Roles,
    [Required, MinLength(8), MaxLength(8)] byte[] Version);
