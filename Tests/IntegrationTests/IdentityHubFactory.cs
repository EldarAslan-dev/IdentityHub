using System.Net;
using System.Security.Cryptography;
using Api.Domain.Entities;
using Api.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace IntegrationTests;

internal sealed class IdentityHubFactory : WebApplicationFactory<global::Program>
{
    public const string Origin = "https://localhost:5080";
    public const string AdminEmail = "admin@example.test";
    public string Password { get; } = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
    public byte[] SigningKey { get; } = RandomNumberGenerator.GetBytes(32);
    private readonly string connection = new SqlConnectionStringBuilder(
        Environment.GetEnvironmentVariable("IDENTITYHUB_TEST_SQLSERVER")
        ?? throw new InvalidOperationException("Set IDENTITYHUB_TEST_SQLSERVER to an isolated SQL Server instance."))
    {
        InitialCatalog = $"IdentityHub_Test_{Guid.NewGuid():N}"
    }.ConnectionString;

    public async Task MigrateAsync()
    {
        await using var db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connection).Options);
        await db.Database.MigrateAsync();
    }

    public BrowserClient Browser() => new(CreateClient(new WebApplicationFactoryClientOptions
    {
        BaseAddress = new Uri(Origin), AllowAutoRedirect = false, HandleCookies = false
    }));

    public AppDbContext CreateDbContext() =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connection).Options);

    public async Task<Guid> AddSecondAdminAsync(string email)
    {
        await using var scope = Services.CreateAsyncScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<User>>();
        var user = new User
        {
            Id = Guid.NewGuid(), UserName = email, Email = email, FullName = "Second Admin",
            CreatedAt = DateTimeOffset.UtcNow, EmailConfirmed = true
        };
        Assert.True((await users.CreateAsync(user, Password)).Succeeded);
        Assert.True((await users.AddToRoleAsync(user, "Admin")).Succeeded);
        return user.Id;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
            new Dictionary<string, string?>
            {
                ["ConnectionStrings:IdentityHub"] = connection,
                ["Jwt:SigningKey"] = Convert.ToBase64String(SigningKey),
                ["BrowserOrigins:0"] = Origin,
                ["Seed:Enabled"] = "true",
                ["Seed:Admin:Email"] = AdminEmail,
                ["Seed:Admin:Password"] = Password,
                ["Seed:MemberOne:Email"] = "member1@example.test",
                ["Seed:MemberOne:Password"] = Password,
                ["Seed:MemberTwo:Email"] = "member2@example.test",
                ["Seed:MemberTwo:Password"] = Password
            }));
        builder.ConfigureServices(services => services.AddTransient<IStartupFilter, LocalConnection>());
    }

    private sealed class LocalConnection : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.Use(async (context, continuePipeline) =>
            {
                context.Connection.RemoteIpAddress = IPAddress.Loopback;
                await continuePipeline();
            });
            next(app);
        };
    }
}
