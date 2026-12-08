using Api.Infrastructure.Authentication;

namespace UnitTests;

public sealed class AuthenticationTests
{
    [Fact]
    public void TotpAcceptsKnownCodeOnceAndRejectsOutsideWindow()
    {
        const string key = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
        var now = DateTimeOffset.FromUnixTimeSeconds(59);
        Assert.Equal(1L, Totp.Verify(key, "287082", now, null));
        Assert.Null(Totp.Verify(key, "287082", now, 1));
        Assert.Null(Totp.Verify(key, "287082", now.AddSeconds(61), null));
        Assert.Null(Totp.Verify(key, "１２３４５６", now, null));
    }

    [Fact]
    public void OpaqueTokensAreCanonicalAndProduceUniqueHashes()
    {
        var token = TokenService.NewOpaqueToken();
        var hash = Assert.IsType<byte[]>(TokenService.HashOpaqueToken(token));
        Assert.Equal(43, token.Length);
        Assert.Equal(32, hash.Length);
        Assert.False(hash.SequenceEqual(Assert.IsType<byte[]>(TokenService.HashOpaqueToken(TokenService.NewOpaqueToken()))));
        Assert.Null(TokenService.HashOpaqueToken(token[..^1]));
        Assert.Null(TokenService.HashOpaqueToken(token[..^1] + "!"));
    }
}
