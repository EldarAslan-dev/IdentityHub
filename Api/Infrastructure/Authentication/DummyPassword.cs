using System.Security.Cryptography;
using Api.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace Api.Infrastructure.Authentication;

internal sealed class DummyPassword(IOptions<PasswordHasherOptions> options)
{
    private readonly PasswordHasher<User> hasher = new(options);
    private readonly User user = new() { FullName = "" };
    private string? hash;

    public void Verify(string password)
    {
        var current = LazyInitializer.EnsureInitialized(ref hash,
            () => hasher.HashPassword(user, Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))));
        hasher.VerifyHashedPassword(user, current, password);
    }
}
