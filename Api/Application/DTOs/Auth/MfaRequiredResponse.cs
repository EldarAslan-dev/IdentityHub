namespace Api.Application.DTOs.Auth;

public sealed record MfaRequiredResponse(bool MfaRequired, string ChallengeToken);
