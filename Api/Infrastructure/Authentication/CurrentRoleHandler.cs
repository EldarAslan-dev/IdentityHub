using Api.Persistence.Repositories;
using Microsoft.AspNetCore.Authorization;

namespace Api.Infrastructure.Authentication;

internal sealed class CurrentRoleHandler(SecurityRepository repository, IHttpContextAccessor http)
    : AuthorizationHandler<CurrentRoleRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context,
        CurrentRoleRequirement requirement)
    {
        if (!CurrentUser.TryGetId(context.User, out var id))
        {
            return;
        }

        var ct = http.HttpContext?.RequestAborted ?? CancellationToken.None;
        var permitted = requirement.AdminPermission is string code
            ? await repository.HasAdminPermissionAsync(id, code, ct)
            : await repository.RolesFor(id).AnyAsync(role => role.Name == SecurityDefaults.Member ||
                role.Name == SecurityDefaults.Admin, ct);
        if (permitted)
        {
            context.Succeed(requirement);
        }
    }
}
