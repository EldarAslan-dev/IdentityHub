namespace Api.Infrastructure.Authentication;

internal sealed class JwtOptions
{
    public string Issuer { get; init; } = "";
    public string Audience { get; init; } = "";
    public string SigningKey { get; init; } = "";

    public static byte[] DecodeKey(string value) =>
        Convert.TryFromBase64String(value, new byte[value.Length], out _) ? Convert.FromBase64String(value) : [];
}
