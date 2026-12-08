using Microsoft.AspNetCore.Authorization;

namespace Api.Infrastructure.Authentication;

internal sealed record CurrentRoleRequirement(string? AdminPermission) : IAuthorizationRequirement;
