using System.ComponentModel.DataAnnotations;
using Api.Infrastructure.Authentication;

namespace Api.Application.DTOs.Auth;

public sealed record MfaDisableRequest([Required, StringLength(SecurityDefaults.PasswordMax)] string Password,
    [Required, RegularExpression("^[0-9]{6}$")] string Code);
