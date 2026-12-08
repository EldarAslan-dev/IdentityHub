namespace Api.Infrastructure.Authentication;

internal static class RefreshCookie
{
    public static string? Read(HttpRequest request) => request.Cookies[SecurityDefaults.CookieName];

    public static void Set(HttpResponse response, string token, DateTimeOffset expiresAt)
    {
        var options = Options();
        options.Expires = expiresAt;
        response.Cookies.Append(SecurityDefaults.CookieName, token, options);
    }

    public static void Clear(HttpResponse response) => response.Cookies.Delete(SecurityDefaults.CookieName, Options());

    private static CookieOptions Options() => new()
    {
        Secure = true, HttpOnly = true, SameSite = SameSiteMode.Lax, Path = SecurityDefaults.CookiePath,
        IsEssential = true
    };
}
