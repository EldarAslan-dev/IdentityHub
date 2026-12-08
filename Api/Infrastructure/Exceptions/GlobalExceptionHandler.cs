using Api.Persistence;
using Microsoft.AspNetCore.Diagnostics;

namespace Api.Infrastructure.Exceptions;

internal sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        if (cancellationToken.IsCancellationRequested)
        {
            return true;
        }

        context.Response.StatusCode = exception switch
        {
            DbUpdateConcurrencyException => StatusCodes.Status409Conflict,
            SecurityTransactionUnavailableException => StatusCodes.Status503ServiceUnavailable,
            _ => StatusCodes.Status500InternalServerError
        };
        if (context.Response.StatusCode == StatusCodes.Status500InternalServerError)
        {
            logger.LogError("Unhandled {ExceptionType} for trace {TraceId}",
                exception.GetType().Name, context.TraceIdentifier);
        }

        return await context.RequestServices.GetRequiredService<IProblemDetailsService>()
            .TryWriteAsync(new() { HttpContext = context });
    }
}
