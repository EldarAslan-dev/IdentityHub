using Api.Application.Common;
using Api.Application.DTOs.Auth;

namespace Api.Application.Services.Interfaces;

public interface IMfaChallengeService
{
    Task<Result<AuthGrant>> CompleteAsync(MfaChallengeRequest request, string device, CancellationToken ct);
}
