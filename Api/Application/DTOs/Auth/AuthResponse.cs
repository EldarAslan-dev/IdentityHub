namespace Api.Application.DTOs.Auth;

public sealed record AuthResponse(string AccessToken, DateTimeOffset ExpiresAt, ProfileResponse User);
