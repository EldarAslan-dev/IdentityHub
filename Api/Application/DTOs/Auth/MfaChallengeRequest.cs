using System.ComponentModel.DataAnnotations;

namespace Api.Application.DTOs.Auth;

public sealed record MfaChallengeRequest([Required, StringLength(43)] string ChallengeToken,
    [Required, StringLength(32)] string Code, bool IsRecoveryCode);
