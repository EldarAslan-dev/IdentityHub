namespace Api.Application.DTOs.Sessions;

public sealed record SessionResponse(Guid Id, DateTimeOffset CreatedAt, DateTimeOffset ExpiresAt,
    string DeviceLabel, bool IsCurrent);
