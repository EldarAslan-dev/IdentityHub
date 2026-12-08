namespace Api.Infrastructure.Authentication;

internal static class SecurityDefaults
{
    public const string Member = "Member";
    public const string Admin = "Admin";
    public const int PasswordMin = 12;
    public const int PasswordMax = 128;
    public const int MaxAttempts = 5;
    public const string CookieName = "__Secure-IdentityHub.Refresh";
    public const string CookiePath = "/api/auth";
    public const string CsrfHeader = "X-CSRF-TOKEN";
    public const string AuthLimit = "auth";
    public static readonly TimeSpan AccessLifetime = TimeSpan.FromMinutes(5);
    public static readonly TimeSpan SessionLifetime = TimeSpan.FromDays(7);
    public static readonly TimeSpan ChallengeLifetime = TimeSpan.FromMinutes(3);
}
