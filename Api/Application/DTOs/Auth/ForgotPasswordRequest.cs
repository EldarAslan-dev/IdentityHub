using System.ComponentModel.DataAnnotations;

namespace Api.Application.DTOs.Auth;

public sealed record ForgotPasswordRequest([Required, StringLength(254)] string Email);
