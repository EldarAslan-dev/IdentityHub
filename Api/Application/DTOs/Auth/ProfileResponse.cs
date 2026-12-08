namespace Api.Application.DTOs.Auth;

public sealed record ProfileResponse(Guid Id, string Email, string FullName, string[] Roles,
    string[] Permissions, bool MfaEnabled);
