using System.Buffers.Binary;
using System.Globalization;
using System.Security.Cryptography;

namespace Api.Infrastructure.Authentication;

internal static class Totp
{
    private const string Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private const int StepSeconds = 30;
    private const int Digits = 6;

    public static long? Verify(string key, string code, DateTimeOffset now, long? lastStep)
    {
        if (code.Length != Digits || code.Any(character => !char.IsAsciiDigit(character)))
        {
            return null;
        }

        var secret = DecodeBase32(key);
        var current = now.ToUnixTimeSeconds() / StepSeconds;
        long? accepted = null;
        Span<byte> counter = stackalloc byte[sizeof(long)];
        for (var step = current - 1; step <= current + 1; step++)
        {
            BinaryPrimitives.WriteInt64BigEndian(counter, step);
            var hash = HMACSHA1.HashData(secret, counter);
            var offset = hash[^1] & 0x0F;
            var value = (BinaryPrimitives.ReadInt32BigEndian(hash.AsSpan(offset, 4)) & int.MaxValue) % 1_000_000;
            var expected = value.ToString("D6", CultureInfo.InvariantCulture);
            if (CryptographicOperations.FixedTimeEquals(System.Text.Encoding.ASCII.GetBytes(expected),
                    System.Text.Encoding.ASCII.GetBytes(code)) && (lastStep is null || step > lastStep))
            {
                accepted = step;
            }
        }

        return accepted;
    }

    private static byte[] DecodeBase32(string key)
    {
        var bytes = new byte[key.Length * 5 / 8];
        var buffer = 0;
        var bits = 0;
        var index = 0;
        foreach (var character in key)
        {
            var value = Alphabet.IndexOf(char.ToUpperInvariant(character));
            if (value < 0)
            {
                throw new InvalidOperationException("Invalid stored authenticator key.");
            }

            buffer = (buffer << 5) | value;
            bits += 5;
            if (bits >= 8)
            {
                bits -= 8;
                bytes[index++] = (byte)(buffer >> bits);
            }
        }

        return bytes;
    }
}
