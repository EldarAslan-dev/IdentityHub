using System.Text.Json;
using System.Text.Json.Serialization;
using Api.Application.Common;
using Api.Infrastructure.Exceptions;
using Api.Persistence;
using Microsoft.AspNetCore.Mvc;

namespace Api.Infrastructure.Extensions;

internal static class ServiceCollectionExtensions
{
    public static IServiceCollection AddIdentityHub(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddControllers().AddJsonOptions(options =>
        {
            options.JsonSerializerOptions.Converters.Add(
                new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false));
            options.JsonSerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
        });
        services.Configure<ApiBehaviorOptions>(options => options.InvalidModelStateResponseFactory = context =>
        {
            var problem = new ValidationProblemDetails(context.ModelState)
            {
                Status = 400,
                Title = "Request validation failed",
                Instance = context.HttpContext.Request.Path
            };
            problem.Extensions["code"] = ErrorCodes.FromStatus(400);
            problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;
            return new BadRequestObjectResult(problem) { ContentTypes = { "application/problem+json" } };
        });
        services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
        {
            var problem = context.ProblemDetails;
            problem.Instance ??= context.HttpContext.Request.Path;
            problem.Detail ??= "The request could not be completed.";
            problem.Extensions.TryAdd("traceId", context.HttpContext.TraceIdentifier);
            problem.Extensions.TryAdd("code", ErrorCodes.FromStatus(problem.Status ?? 500));
        });
        services.AddExceptionHandler<GlobalExceptionHandler>();
        services.AddOpenApi();
        services.AddDbContext<AppDbContext>(options => options.UseSqlServer(
            configuration.GetConnectionString("IdentityHub")
                ?? throw new InvalidOperationException("Required configuration: ConnectionStrings:IdentityHub")));
        services.AddOptions<DatabaseConfiguration>().Validate(
            _ => !string.IsNullOrWhiteSpace(configuration.GetConnectionString("IdentityHub")),
            "Required configuration: ConnectionStrings:IdentityHub").ValidateOnStart();
        services.AddHealthChecks().AddCheck<DatabaseHealthCheck>("sql-server", timeout: TimeSpan.FromSeconds(5));
        services.AddIdentityHubSecurity(configuration);
        services.AddCors(options => options.AddDefaultPolicy(policy =>
            policy.WithOrigins(configuration.GetSection("BrowserOrigins").Get<string[]>() ?? [])
                .WithMethods("GET", "POST", "PUT", "DELETE")
                .WithHeaders("Authorization", "Content-Type", "X-CSRF-TOKEN")
                .AllowCredentials()));
        return services;
    }

    private sealed class DatabaseConfiguration;
}
