using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using Api.Application.DTOs.Auth;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Api.Infrastructure.Authentication;

internal sealed class TokenService(IOptions<JwtOptions> options, TimeProvider clock)
{
    public AuthResponse Issue(ProfileResponse user, Guid familyId)
    {
        var settings = options.Value;
        var now = clock.GetUtcNow();
        var expiresAt = now.Add(SecurityDefaults.AccessLifetime);
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString("D")),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("D")),
            new("sid", familyId.ToString("D"))
        };
        var token = new JwtSecurityToken(settings.Issuer, settings.Audience, claims, now.UtcDateTime,
            expiresAt.UtcDateTime, new SigningCredentials(
                new SymmetricSecurityKey(JwtOptions.DecodeKey(settings.SigningKey)), SecurityAlgorithms.HmacSha256));
        return new AuthResponse(new JwtSecurityTokenHandler().WriteToken(token), expiresAt, user);
    }

    public static string NewOpaqueToken() => WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(32));

    public static byte[]? HashOpaqueToken(string? value)
    {
        if (value is not { Length: 43 } || value.Any(character =>
                !char.IsAsciiLetterOrDigit(character) && character is not ('-' or '_')))
        {
            return null;
        }

        var bytes = WebEncoders.Base64UrlDecode(value);
        return WebEncoders.Base64UrlEncode(bytes) == value ? SHA256.HashData(bytes) : null;
    }
}
