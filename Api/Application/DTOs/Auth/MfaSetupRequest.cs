using System.ComponentModel.DataAnnotations;
using Api.Infrastructure.Authentication;

namespace Api.Application.DTOs.Auth;

public sealed record MfaSetupRequest([Required, StringLength(SecurityDefaults.PasswordMax)] string Password);
