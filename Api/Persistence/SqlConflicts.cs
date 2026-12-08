using Microsoft.Data.SqlClient;

namespace Api.Persistence;

internal static class SqlConflicts
{
    public static bool IsDuplicateAccount(DbUpdateException exception) =>
        exception.InnerException is SqlException sql && sql.Errors.Cast<SqlError>().Any(error =>
            (error.Number is 2601 or 2627) && (error.Message.Contains("'UX_Users_NormalizedEmail'", StringComparison.Ordinal)
                || error.Message.Contains("'UserNameIndex'", StringComparison.Ordinal)));
}
