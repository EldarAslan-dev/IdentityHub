namespace Api.Application.DTOs.Auth;

public sealed record MfaSetupResponse(string Secret, string OtpauthUri);
