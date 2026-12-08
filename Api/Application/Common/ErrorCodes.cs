namespace Api.Application.Common;

internal static class ErrorCodes
{
    public static string FromStatus(int status) => status switch
    {
        400 => "validation_error",
        401 => "invalid_credentials",
        403 => "forbidden",
        404 => "not_found",
        409 => "conflict",
        422 => "business_rule_violation",
        429 => "rate_limited",
        503 => "unavailable",
        _ => "unexpected_error"
    };
}
