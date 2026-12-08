using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Api.Infrastructure.Authentication;

internal sealed class BrowserSecurityFilter(IConfiguration configuration, IAntiforgery antiforgery) : IAsyncAuthorizationFilter
{
    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        var request = context.HttpContext.Request;
        var origins = request.Headers.Origin;
        var expected = $"{request.Scheme}://{request.Host}";
        var allowed = configuration.GetSection("BrowserOrigins").Get<string[]>() ?? [];
        var originValid = origins.Count == 1 && string.Equals(origins[0], expected, StringComparison.Ordinal)
            && allowed.Contains(expected, StringComparer.Ordinal);
        if (HttpMethods.IsGet(request.Method) && origins.Count == 0)
        {
            originValid = allowed.Contains(expected, StringComparer.Ordinal) &&
                request.Headers["Sec-Fetch-Site"].ToString() is "" or "same-origin" or "none";
        }

        if (!request.IsHttps || !originValid || (!HttpMethods.IsGet(request.Method) &&
            (request.Headers[SecurityDefaults.CsrfHeader].Count != 1 ||
                string.IsNullOrWhiteSpace(request.Headers[SecurityDefaults.CsrfHeader][0]) ||
                !await antiforgery.IsRequestValidAsync(context.HttpContext))))
        {
            context.Result = new StatusCodeResult(StatusCodes.Status403Forbidden);
        }
    }
}
