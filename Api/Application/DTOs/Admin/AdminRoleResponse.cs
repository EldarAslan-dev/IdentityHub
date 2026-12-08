namespace Api.Application.DTOs.Admin;

public sealed record AdminRoleResponse(Guid Id, string Name, string[] PermissionCodes, byte[] Version);
