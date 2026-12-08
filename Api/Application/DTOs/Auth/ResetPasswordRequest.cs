using System.ComponentModel.DataAnnotations;
using Api.Infrastructure.Authentication;

namespace Api.Application.DTOs.Auth;

public sealed record ResetPasswordRequest(Guid UserId, [Required, StringLength(4096)] string Token,
    [Required, StringLength(SecurityDefaults.PasswordMax, MinimumLength = SecurityDefaults.PasswordMin)] string NewPassword);
