using System.ComponentModel.DataAnnotations;

namespace Api.Application.DTOs.Auth;

public sealed record VerifyEmailRequest(Guid UserId, [Required, StringLength(4096)] string Token);
