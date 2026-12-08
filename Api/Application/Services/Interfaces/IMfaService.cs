using Api.Application.Common;
using Api.Application.DTOs.Auth;

namespace Api.Application.Services.Interfaces;

public interface IMfaService
{
    Task<Result<MfaSetupResponse>> SetupAsync(Guid id, MfaSetupRequest request, CancellationToken ct);
    Task<Result<MfaConfirmResponse>> ConfirmAsync(Guid id, MfaConfirmRequest request, CancellationToken ct);
    Task<Result<bool>> DisableAsync(Guid id, MfaDisableRequest request, CancellationToken ct);
}
