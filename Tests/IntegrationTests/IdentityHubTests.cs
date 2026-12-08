using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace IntegrationTests;

public sealed class IdentityHubTests
{
    [Fact]
    public async Task ParallelRegistrationCommitsOneAccountAndRejectsTheDuplicate()
    {
        await using var factory = await StartAsync();
        using var first = factory.Browser();
        using var second = factory.Browser();
        using var admin = factory.Browser();
        const string email = "parallel@example.test";
        var responses = await Task.WhenAll(
            RegisterAsync(first, email, factory.Password), RegisterAsync(second, email.ToUpperInvariant(), factory.Password));
        try
        {
            Assert.Single(responses, response => response.StatusCode == HttpStatusCode.Created);
            var conflict = Assert.Single(responses, response => response.StatusCode == HttpStatusCode.Conflict);
            Assert.Equal("conflict", (await BrowserClient.JsonAsync(conflict, HttpStatusCode.Conflict)).GetProperty("code").GetString());
            await admin.LoginAsync(IdentityHubFactory.AdminEmail, factory.Password);
            using var rows = await admin.SendAsync(HttpMethod.Get, "/api/admin/users?search=parallel");
            Assert.Equal(1, (await BrowserClient.JsonAsync(rows, HttpStatusCode.OK)).GetProperty("totalCount").GetInt32());
        }
        finally
        {
            foreach (var response in responses)
            {
                response.Dispose();
            }
        }
    }

    [Fact]
    public async Task InvalidAndExpiredTokensAreUnauthorizedAndMemberIsForbidden()
    {
        await using var factory = await StartAsync();
        using var member = factory.Browser();
        await member.LoginAsync("member1@example.test", factory.Password);
        using var me = await member.SendAsync(HttpMethod.Get, "/api/me");
        var user = (await BrowserClient.JsonAsync(me, HttpStatusCode.OK)).GetProperty("id").GetGuid();
        await ExpectAsync(member.SendAsync(HttpMethod.Get, "/api/admin/users"), HttpStatusCode.Forbidden);
        member.AccessToken = "invalid";
        await ExpectAsync(member.SendAsync(HttpMethod.Get, "/api/me"), HttpStatusCode.Unauthorized);
        var jwt = new JwtSecurityToken("IdentityHub", "IdentityHub", [new Claim("sub", user.ToString("D"))],
            DateTime.UtcNow.AddMinutes(-10), DateTime.UtcNow.AddMinutes(-5),
            new SigningCredentials(new SymmetricSecurityKey(factory.SigningKey), SecurityAlgorithms.HmacSha256));
        member.AccessToken = new JwtSecurityTokenHandler().WriteToken(jwt);
        await ExpectAsync(member.SendAsync(HttpMethod.Get, "/api/me"), HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task RefreshIsOriginAndCsrfProtectedAndConcurrentReuseRevokesTheFamily()
    {
        await using var factory = await StartAsync();
        using var first = factory.Browser();
        using var second = factory.Browser();
        await first.LoginAsync("member1@example.test", factory.Password);
        await second.InitAsync();
        second.RefreshToken = first.RefreshToken;
        await ExpectAsync(RefreshAsync(first, "https://untrusted.example.test"), HttpStatusCode.Forbidden);
        await ExpectAsync(RefreshAsync(first, omitCsrf: true), HttpStatusCode.Forbidden);
        var responses = await Task.WhenAll(RefreshAsync(first), RefreshAsync(second));
        try
        {
            var success = Assert.Single(responses, response => response.IsSuccessStatusCode);
            Assert.Single(responses, response => response.StatusCode == HttpStatusCode.Unauthorized);
            var cookie = Assert.Single(success.Headers.GetValues("Set-Cookie"));
            Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);
            Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
            Assert.Contains("samesite=lax", cookie, StringComparison.OrdinalIgnoreCase);
            Assert.Contains("path=/api/auth", cookie, StringComparison.OrdinalIgnoreCase);
            Assert.False((await BrowserClient.JsonAsync(success, HttpStatusCode.OK)).TryGetProperty("refreshToken", out _));
            await ExpectAsync(RefreshAsync(first), HttpStatusCode.Unauthorized);
            await ExpectAsync(RefreshAsync(second), HttpStatusCode.Unauthorized);
        }
        finally
        {
            foreach (var response in responses)
            {
                response.Dispose();
            }
        }
    }

    [Fact]
    public async Task PasswordResetRevokesEverySessionAndCannotBeReplayed()
    {
        await using var factory = await StartAsync();
        using var first = factory.Browser();
        using var second = factory.Browser();
        using var admin = factory.Browser();
        const string email = "member1@example.test";
        await first.LoginAsync(email, factory.Password);
        await second.LoginAsync(email, factory.Password);
        await admin.LoginAsync(IdentityHubFactory.AdminEmail, factory.Password);
        await ExpectAsync(first.SendAsync(HttpMethod.Post, "/api/auth/forgot-password", new { email }), HttpStatusCode.Accepted);
        await ExpectAsync(first.SendAsync(HttpMethod.Post, "/api/auth/forgot-password", new { email = "absent@example.test" }),
            HttpStatusCode.Accepted);
        var message = await ReadMailAsync(admin, "reset-password");
        var reset = new { userId = message.GetProperty("userId").GetGuid(), token = message.GetProperty("token").GetString(),
            newPassword = factory.Password + " reset" };
        await ExpectAsync(first.SendAsync(HttpMethod.Post, "/api/auth/reset-password", reset), HttpStatusCode.NoContent);
        await ExpectAsync(first.SendAsync(HttpMethod.Post, "/api/auth/reset-password", reset), HttpStatusCode.BadRequest);
        await ExpectAsync(RefreshAsync(first), HttpStatusCode.Unauthorized);
        await ExpectAsync(RefreshAsync(second), HttpStatusCode.Unauthorized);
        await second.LoginAsync(email, reset.newPassword);
    }

    [Fact]
    public async Task DemotionTakesEffectImmediatelyAndLastAdminCannotBeRemoved()
    {
        await using var factory = await StartAsync();
        using var first = factory.Browser();
        using var second = factory.Browser();
        await first.LoginAsync(IdentityHubFactory.AdminEmail, factory.Password);
        const string secondEmail = "admin2@example.test";
        var secondId = await factory.AddSecondAdminAsync(secondEmail);
        await second.LoginAsync(secondEmail, factory.Password);

        using var users = await second.SendAsync(HttpMethod.Get, "/api/admin/users?search=Admin");
        var items = (await BrowserClient.JsonAsync(users, HttpStatusCode.OK)).GetProperty("items").EnumerateArray().ToArray();
        var target = Assert.Single(items, item => item.GetProperty("email").GetString() == IdentityHubFactory.AdminEmail);
        var id = target.GetProperty("id").GetGuid();
        var update = new { roles = new[] { "Member" }, version = target.GetProperty("version").GetString() };
        using var demotion = await second.SendAsync(HttpMethod.Put, $"/api/admin/users/{id}/roles", update);
        Assert.Equal("Member", (await BrowserClient.JsonAsync(demotion, HttpStatusCode.OK)).GetProperty("roles")[0].GetString());
        await ExpectAsync(first.SendAsync(HttpMethod.Get, "/api/admin/users"), HttpStatusCode.Forbidden);
        await ExpectAsync(RefreshAsync(first), HttpStatusCode.Unauthorized);
        await ExpectAsync(second.SendAsync(HttpMethod.Put, $"/api/admin/users/{id}/roles", update), HttpStatusCode.Conflict);

        var last = Assert.Single(items, item => item.GetProperty("id").GetGuid() == secondId);
        await ExpectAsync(second.SendAsync(HttpMethod.Put, $"/api/admin/users/{secondId}/roles",
            new { update.roles, version = last.GetProperty("version").GetString() }), HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task PermissionUpdateRejectsStaleWritesAndRevokesExistingAdminSessions()
    {
        await using var factory = await StartAsync();
        using var admin = factory.Browser();
        await admin.LoginAsync(IdentityHubFactory.AdminEmail, factory.Password);
        using var response = await admin.SendAsync(HttpMethod.Get, "/api/admin/roles");
        var root = (await BrowserClient.JsonAsync(response, HttpStatusCode.OK)).EnumerateArray();
        var role = Assert.Single(root, item => item.GetProperty("name").GetString() == "Admin");
        var path = $"/api/admin/roles/{role.GetProperty("id").GetGuid()}/permissions";
        var version = role.GetProperty("version").GetString();
        await ExpectAsync(admin.SendAsync(HttpMethod.Put, path, new { permissionCodes = Array.Empty<string>(), version }),
            HttpStatusCode.Conflict);
        var update = new { permissionCodes = new[] { "users.manage", "roles.manage", "audit.read" }, version };
        using var success = await admin.SendAsync(HttpMethod.Put, path, update);
        var changed = await BrowserClient.JsonAsync(success, HttpStatusCode.OK);
        Assert.NotEqual(version, changed.GetProperty("version").GetString());
        await ExpectAsync(admin.SendAsync(HttpMethod.Get, "/api/admin/users"), HttpStatusCode.Forbidden);
        await ExpectAsync(admin.SendAsync(HttpMethod.Put, path, update), HttpStatusCode.Conflict);
        await ExpectAsync(RefreshAsync(admin), HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task FailedAuditInsertRollsBackRotationWithoutDeliveringASuccessorCookie()
    {
        await using var factory = await StartAsync();
        using var member = factory.Browser();
        await member.LoginAsync("member1@example.test", factory.Password);
        await using var db = factory.CreateDbContext();
        await db.Database.ExecuteSqlRawAsync("""
            ALTER TABLE dbo.AuditEvents ADD CONSTRAINT CK_Test_RejectRotationAudit CHECK ([Action] <> 'refresh.rotate');
            """);

        using var failed = await RefreshAsync(member);
        Assert.Equal(HttpStatusCode.InternalServerError, failed.StatusCode);
        Assert.False(failed.Headers.Contains("Set-Cookie"));
        var session = await db.RefreshSessions.AsNoTracking().SingleAsync();
        Assert.Null(session.ConsumedAt);
        Assert.Null(session.ReplacedById);
        Assert.False(await db.AuditEvents.AnyAsync(entry => entry.Action == "refresh.rotate"));
    }

    [Fact]
    public async Task VerifiedAccountEnrollsMfaRejectsWrongAndReplayedChallengesAndRevokesOwnedSession()
    {
        await using var factory = await StartAsync();
        using var admin = factory.Browser();
        using var member = factory.Browser();
        const string email = "endtoend@example.test";
        await admin.LoginAsync(IdentityHubFactory.AdminEmail, factory.Password);
        using var registration = await RegisterAsync(member, email, factory.Password);
        var id = (await BrowserClient.JsonAsync(registration, HttpStatusCode.Created)).GetProperty("id").GetGuid();
        await member.InitAsync();
        await ExpectAsync(member.SendAsync(HttpMethod.Post, "/api/auth/login",
            new { email, password = factory.Password }, cookieMutation: true), HttpStatusCode.Unauthorized);
        var mail = await ReadMailAsync(admin, "verify-email");
        Assert.Equal(id, mail.GetProperty("userId").GetGuid());
        await ExpectAsync(member.SendAsync(HttpMethod.Post, "/api/auth/verify-email",
            new { userId = id, token = mail.GetProperty("token").GetString() }), HttpStatusCode.NoContent);
        await member.LoginAsync(email, factory.Password);

        using var setup = await member.SendAsync(HttpMethod.Post, "/api/auth/mfa/setup", new { password = factory.Password });
        var secret = (await BrowserClient.JsonAsync(setup, HttpStatusCode.OK)).GetProperty("secret").GetString() ?? "";
        using var confirmation = await member.SendAsync(HttpMethod.Post, "/api/auth/mfa/confirm", new
        {
            code = TotpFixture.Code(secret, DateTimeOffset.UtcNow)
        });
        var codes = (await BrowserClient.JsonAsync(confirmation, HttpStatusCode.OK)).GetProperty("recoveryCodes");
        Assert.Equal(10, codes.GetArrayLength());
        await ExpectAsync(RefreshAsync(member), HttpStatusCode.Unauthorized);

        using var login = await member.SendAsync(HttpMethod.Post, "/api/auth/login",
            new { email, password = factory.Password }, cookieMutation: true);
        var challenge = await BrowserClient.JsonAsync(login, HttpStatusCode.OK);
        Assert.True(challenge.GetProperty("mfaRequired").GetBoolean());
        Assert.False(login.Headers.Contains("Set-Cookie"));
        var challengeToken = challenge.GetProperty("challengeToken").GetString();
        await ExpectAsync(member.SendAsync(HttpMethod.Post, "/api/auth/mfa/challenge",
            new { challengeToken, code = "wrong", isRecoveryCode = true }, cookieMutation: true), HttpStatusCode.Unauthorized);
        var proof = new { challengeToken, code = codes[0].GetString(), isRecoveryCode = true };
        using var success = await member.SendAsync(HttpMethod.Post, "/api/auth/mfa/challenge", proof, cookieMutation: true);
        member.AccessToken = (await BrowserClient.JsonAsync(success, HttpStatusCode.OK)).GetProperty("accessToken").GetString();
        await ExpectAsync(member.SendAsync(HttpMethod.Post, "/api/auth/mfa/challenge", proof, cookieMutation: true),
            HttpStatusCode.Unauthorized);
        using var list = await member.SendAsync(HttpMethod.Get, "/api/sessions");
        var session = Assert.Single((await BrowserClient.JsonAsync(list, HttpStatusCode.OK)).EnumerateArray());
        Assert.True(session.GetProperty("isCurrent").GetBoolean());
        var path = $"/api/sessions/{session.GetProperty("id").GetGuid()}";
        await ExpectAsync(admin.SendAsync(HttpMethod.Delete, path), HttpStatusCode.NotFound);
        await ExpectAsync(member.SendAsync(HttpMethod.Delete, path), HttpStatusCode.NoContent);
        await ExpectAsync(RefreshAsync(member), HttpStatusCode.Unauthorized);

        using var audit = await admin.SendAsync(HttpMethod.Get, "/api/admin/audit?action=session.revoke");
        Assert.Single((await BrowserClient.JsonAsync(audit, HttpStatusCode.OK)).GetProperty("items").EnumerateArray());
    }

    private static async Task<IdentityHubFactory> StartAsync()
    {
        var factory = new IdentityHubFactory();
        try
        {
            await factory.MigrateAsync();
            return factory;
        }
        catch
        {
            await factory.DisposeAsync();
            throw;
        }
    }

    private static Task<HttpResponseMessage> RegisterAsync(BrowserClient browser, string email, string password) =>
        browser.SendAsync(HttpMethod.Post, "/api/auth/register", new { fullName = "Demo Member", email, password });

    private static Task<HttpResponseMessage> RefreshAsync(BrowserClient browser, string? origin = null, bool omitCsrf = false) =>
        browser.SendAsync(HttpMethod.Post, "/api/auth/refresh", new { }, true, origin, omitCsrf);

    private static async Task ExpectAsync(Task<HttpResponseMessage> pending, HttpStatusCode status)
    {
        using var response = await pending;
        Assert.Equal(status, response.StatusCode);
    }

    private static async Task<JsonElement> ReadMailAsync(BrowserClient admin, string purpose)
    {
        using var mail = await admin.SendAsync(HttpMethod.Get, "/api/dev/mail");
        return Assert.Single((await BrowserClient.JsonAsync(mail, HttpStatusCode.OK)).EnumerateArray(),
            message => message.GetProperty("purpose").GetString() == purpose);
    }
}
