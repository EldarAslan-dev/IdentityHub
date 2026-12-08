using Microsoft.EntityFrameworkCore.Design;

namespace Api.Persistence;

public sealed class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args)
    {
        var configuration = new ConfigurationBuilder()
            .AddUserSecrets<AppDbContextFactory>()
            .AddEnvironmentVariables()
            .Build();
        var connection = configuration.GetConnectionString("IdentityHub")
            ?? throw new InvalidOperationException("Required configuration: ConnectionStrings:IdentityHub");
        return new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connection).Options);
    }
}
