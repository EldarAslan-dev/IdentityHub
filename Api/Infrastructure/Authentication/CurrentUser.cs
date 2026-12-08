using System.Security.Claims;

namespace Api.Infrastructure.Authentication;

internal static class CurrentUser
{
    public static bool TryGetId(ClaimsPrincipal principal, out Guid id) =>
        Guid.TryParse(principal.FindFirstValue("sub"), out id) && id != Guid.Empty;

    public static Guid Id(ClaimsPrincipal principal) =>
        TryGetId(principal, out var id) ? id : throw new InvalidOperationException("Missing validated subject.");

    public static Guid? FamilyId(ClaimsPrincipal principal) =>
        Guid.TryParse(principal.FindFirstValue("sid"), out var id) ? id : null;
}
