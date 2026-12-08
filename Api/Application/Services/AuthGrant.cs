using Api.Application.DTOs.Auth;
using System.Text.Json.Serialization;

namespace Api.Application.Services;

public sealed record AuthGrant(AuthResponse? Response, [property: JsonIgnore] string? RefreshToken = null,
    [property: JsonIgnore] DateTimeOffset? RefreshExpiresAt = null, string? ChallengeToken = null);
