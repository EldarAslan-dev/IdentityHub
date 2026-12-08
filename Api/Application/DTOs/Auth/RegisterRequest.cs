using System.ComponentModel.DataAnnotations;
using Api.Infrastructure.Authentication;

namespace Api.Application.DTOs.Auth;

public sealed record RegisterRequest([Required, StringLength(100)] string FullName,
    [Required, StringLength(254)] string Email,
    [Required, StringLength(SecurityDefaults.PasswordMax, MinimumLength = SecurityDefaults.PasswordMin)] string Password);
