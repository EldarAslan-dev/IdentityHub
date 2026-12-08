using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore.Storage;

namespace Api.Persistence;

public sealed class SecurityTransactions(AppDbContext db)
{
    private const string GlobalResource = "IdentityHub.Security";
    private const int LockTimeoutMs = 5000;

    public async Task<IDbContextTransaction> BeginAsync(Guid? userId, CancellationToken cancellationToken)
    {
        var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            await AcquireAsync(GlobalResource, userId.HasValue ? "Shared" : "Exclusive", cancellationToken);
            if (userId is Guid id)
            {
                await AcquireAsync($"IdentityHub.User.{id:N}", "Exclusive", cancellationToken);
            }

            return transaction;
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }

    private async Task AcquireAsync(string resource, string mode, CancellationToken cancellationToken)
    {
        var result = new SqlParameter("result", SqlDbType.Int) { Direction = ParameterDirection.Output };
        await db.Database.ExecuteSqlRawAsync(
            "EXEC @result = sys.sp_getapplock @Resource, @LockMode, 'Transaction', @LockTimeout",
            [result, new SqlParameter("Resource", resource), new SqlParameter("LockMode", mode),
                new SqlParameter("LockTimeout", LockTimeoutMs)], cancellationToken);
        if (result.Value is not int status || status < 0)
        {
            throw new SecurityTransactionUnavailableException();
        }
    }
}
