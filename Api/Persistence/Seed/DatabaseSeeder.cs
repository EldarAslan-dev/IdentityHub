using Api.Application.Services;
using Api.Domain.Entities;
using Api.Infrastructure.Authentication;
using Microsoft.AspNetCore.Identity;

namespace Api.Persistence.Seed;

internal sealed class DatabaseSeeder(IServiceScopeFactory scopeFactory, IWebHostEnvironment environment,
    IConfiguration configuration, TimeProvider clock) : IHostedService
{
    public async Task StartAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<User>>();
        var roles = scope.ServiceProvider.GetRequiredService<RoleManager<Role>>();
        await using var transaction = await scope.ServiceProvider.GetRequiredService<SecurityTransactions>().BeginAsync(null, ct);
        var member = await EnsureRoleAsync(SecurityDefaults.Member, roles);
        var admin = await roles.FindByNameAsync(SecurityDefaults.Admin);
        var initializeAdmin = admin is null;
        admin ??= await EnsureRoleAsync(SecurityDefaults.Admin, roles);
        foreach (var code in SecurityPolicies.AdminPermissions)
        {
            var permission = await db.Permissions.SingleOrDefaultAsync(permission => permission.Code == code, ct);
            if (permission is null)
            {
                permission = new Permission { Code = code, Description = code, CreatedAt = clock.GetUtcNow() };
                db.Permissions.Add(permission);
            }

            if (initializeAdmin)
            {
                db.RolePermissions.Add(new RolePermission { RoleId = admin.Id, PermissionId = permission.Id });
            }
        }

        if (environment.IsDevelopment() && configuration.GetValue<bool>("Seed:Enabled"))
        {
            await SeedUserAsync("Admin", "Demo Administrator", admin, users);
            await SeedUserAsync("MemberOne", "Demo Member One", member, users);
            await SeedUserAsync("MemberTwo", "Demo Member Two", member, users);
        }

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }

    public Task StopAsync(CancellationToken ct) => Task.CompletedTask;

    private static async Task<Role> EnsureRoleAsync(string name, RoleManager<Role> roles)
    {
        var existing = await roles.FindByNameAsync(name);
        if (existing is not null)
        {
            return existing;
        }

        var role = new Role { Id = Guid.NewGuid(), Name = name };
        AuthService.RequireSuccess(await roles.CreateAsync(role));
        return role;
    }

    private async Task SeedUserAsync(string key, string fullName, Role role, UserManager<User> users)
    {
        var email = configuration[$"Seed:{key}:Email"]?.Trim();
        var password = configuration[$"Seed:{key}:Password"];
        if (string.IsNullOrWhiteSpace(email) || password is not
            { Length: >= SecurityDefaults.PasswordMin and <= SecurityDefaults.PasswordMax })
        {
            throw new InvalidOperationException($"Required valid configuration: Seed:{key}:Email and Seed:{key}:Password");
        }

        if (await users.FindByEmailAsync(email) is not null)
        {
            return;
        }

        var user = new User { Id = Guid.NewGuid(), UserName = email, Email = email,
            FullName = fullName, EmailConfirmed = true, CreatedAt = clock.GetUtcNow() };
        AuthService.RequireSuccess(await users.CreateAsync(user, password));
        AuthService.RequireSuccess(await users.AddToRoleAsync(user,
            role.Name ?? throw new InvalidOperationException("Seed role has no name.")));
    }
}
