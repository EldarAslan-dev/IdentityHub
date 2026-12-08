using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;

namespace Api.Application.Common;

[ApiController]
public abstract class ApiController : ControllerBase
{
    protected IActionResult Respond<T>(Result<T> result) => result.Status switch
    {
        204 => NoContent(),
        < 400 => StatusCode(result.Status, result.Value),
        _ => Failure(result.Status, result.Detail)
    };

    private ObjectResult Failure(int status, string? detail)
    {
        var problem = new ProblemDetails
        {
            Status = status,
            Title = ReasonPhrases.GetReasonPhrase(status),
            Detail = detail ?? "The request could not be completed.",
            Instance = Request.Path
        };
        problem.Extensions["code"] = ErrorCodes.FromStatus(status);
        problem.Extensions["traceId"] = HttpContext.TraceIdentifier;
        return new ObjectResult(problem) { StatusCode = status, ContentTypes = { "application/problem+json" } };
    }
}
