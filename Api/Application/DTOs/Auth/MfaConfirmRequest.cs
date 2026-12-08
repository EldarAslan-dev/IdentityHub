using System.ComponentModel.DataAnnotations;

namespace Api.Application.DTOs.Auth;

public sealed record MfaConfirmRequest([Required, RegularExpression("^[0-9]{6}$")] string Code);
