using Api.Application.Common;
using Api.Application.DTOs.Auth;

namespace Api.Application.Services.Interfaces;

public interface IAuthService
{
    Task<Result<RegisterResponse>> RegisterAsync(RegisterRequest request, CancellationToken ct);
    Task<Result<AuthGrant>> LoginAsync(LoginRequest request, string device, CancellationToken ct);
    Task<Result<bool>> VerifyAsync(VerifyEmailRequest request, CancellationToken ct);
    Task ForgotAsync(ForgotPasswordRequest request, CancellationToken ct);
    Task<Result<bool>> ResetAsync(ResetPasswordRequest request, CancellationToken ct);
}
