namespace Api.Application.Common;

public sealed record Result<T>(T? Value, int Status, string? Detail)
{
    public bool Succeeded => Status < 400;
    public static Result<T> Ok(T value, int status = 200) => new(value, status, null);
    public static Result<T> Fail(int status, string? detail = null) => new(default, status, detail);
}
