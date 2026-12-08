namespace Api.Application.DTOs.Auth;

public sealed record RegisterResponse(Guid Id, string Email, bool VerificationRequired);
