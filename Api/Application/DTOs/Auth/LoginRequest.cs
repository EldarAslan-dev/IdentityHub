using System.ComponentModel.DataAnnotations;
using Api.Infrastructure.Authentication;

namespace Api.Application.DTOs.Auth;

public sealed record LoginRequest([Required, StringLength(254)] string Email,
    [Required, StringLength(SecurityDefaults.PasswordMax)] string Password);
