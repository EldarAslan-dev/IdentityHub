using Api.Application.Common;

namespace Api.Application.Services.Interfaces;

public interface IRefreshSessionService
{
    Task<Result<AuthGrant>> RotateAsync(string? token, string device, CancellationToken ct);
    Task LogoutAsync(string? token, CancellationToken ct);
}
