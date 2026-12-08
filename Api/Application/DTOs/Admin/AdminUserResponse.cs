namespace Api.Application.DTOs.Admin;

public sealed record AdminUserResponse(Guid Id, string Email, string FullName, bool IsActive, bool EmailConfirmed,
    DateTimeOffset CreatedAt, string[] Roles, byte[] Version);
