namespace Api.Application.DTOs.Auth;

public sealed record MfaConfirmResponse(string[] RecoveryCodes);
