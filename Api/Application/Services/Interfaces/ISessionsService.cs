using Api.Application.Common;
using Api.Application.DTOs.Auth;
using Api.Application.DTOs.Sessions;

namespace Api.Application.Services.Interfaces;

public interface ISessionsService
{
    Task<Result<ProfileResponse>> ProfileAsync(Guid owner, CancellationToken ct);
    Task<SessionResponse[]> ListAsync(Guid owner, Guid? current, CancellationToken ct);
    Task<Result<bool>> RevokeAsync(Guid owner, Guid sessionId, CancellationToken ct);
}
