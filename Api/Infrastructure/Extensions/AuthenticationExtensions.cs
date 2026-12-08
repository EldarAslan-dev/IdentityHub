using System.Net;
using System.Threading.RateLimiting;
using Api.Application.Services;
using Api.Application.Services.Interfaces;
using Api.Domain.Entities;
using Api.Infrastructure.Authentication;
using Api.Infrastructure.Mail;
using Api.Persistence;
using Api.Persistence.Repositories;
using Api.Persistence.Seed;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Api.Infrastructure.Extensions;

internal static class AuthenticationExtensions
{
    public static void AddIdentityHubSecurity(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddHttpContextAccessor();
        services.AddIdentityCore<User>(options =>
        {
            options.User.RequireUniqueEmail = true;
            options.User.AllowedUserNameCharacters = "";
            options.Password.RequiredLength = SecurityDefaults.PasswordMin;
            options.Password.RequireDigit = false;
            options.Password.RequireUppercase = false;
            options.Password.RequireLowercase = false;
            options.Password.RequireNonAlphanumeric = false;
            options.Lockout.MaxFailedAccessAttempts = SecurityDefaults.MaxAttempts;
            options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            options.SignIn.RequireConfirmedEmail = true;
        }).AddRoles<Role>().AddEntityFrameworkStores<AppDbContext>().AddDefaultTokenProviders();
        services.Configure<DataProtectionTokenProviderOptions>(options => options.TokenLifespan = TimeSpan.FromMinutes(30));
        services.AddOptions<JwtOptions>().Bind(configuration.GetSection("Jwt"))
            .Validate(options => !string.IsNullOrWhiteSpace(options.Issuer) && !string.IsNullOrWhiteSpace(options.Audience),
                "Required configuration: Jwt:Issuer and Jwt:Audience")
            .Validate(options => JwtOptions.DecodeKey(options.SigningKey).Length >= 32,
                "Required configuration: Jwt:SigningKey (base64-encoded 32 or more random bytes)")
            .ValidateOnStart();
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtOptions>>((options, settings) =>
            {
                var jwt = settings.Value;
                options.MapInboundClaims = false;
                options.IncludeErrorDetails = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true, ValidIssuer = jwt.Issuer,
                    ValidateAudience = true, ValidAudience = jwt.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(JwtOptions.DecodeKey(jwt.SigningKey)),
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                    ValidateLifetime = true, RequireExpirationTime = true, RequireSignedTokens = true,
                    ClockSkew = TimeSpan.FromSeconds(30)
                };
                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = async context =>
                    {
                        if (context.Principal is not { } principal || !CurrentUser.TryGetId(principal, out var id))
                        {
                            context.Fail("Invalid subject.");
                            return;
                        }

                        var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                        if (!await db.Users.AnyAsync(user => user.Id == id && user.IsActive && user.EmailConfirmed,
                                context.HttpContext.RequestAborted))
                        {
                            context.Fail("Unavailable subject.");
                        }
                    }
                };
            });
        services.AddAuthorizationBuilder()
            .AddPolicy(SecurityPolicies.MemberOrAdmin, policy => policy.RequireAuthenticatedUser()
                .AddRequirements(new CurrentRoleRequirement(null)));
        foreach (var permission in SecurityPolicies.AdminPermissions)
        {
            services.AddAuthorizationBuilder().AddPolicy(permission, policy => policy.RequireAuthenticatedUser()
                .AddRequirements(new CurrentRoleRequirement(permission)));
        }

        services.AddScoped<Microsoft.AspNetCore.Authorization.IAuthorizationHandler, CurrentRoleHandler>();
        services.AddAntiforgery(options =>
        {
            options.HeaderName = SecurityDefaults.CsrfHeader;
            options.Cookie.Name = "__Host-IdentityHub.Csrf";
            options.Cookie.Path = "/";
            options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Strict;
        });
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = 429;
            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, IPAddress>(context =>
                Limit(context, 300));
            options.AddPolicy(SecurityDefaults.AuthLimit, context => Limit(context, 30));
        });

        services.AddSingleton<LocalMailSink>();
        services.AddSingleton<DummyPassword>();
        services.AddScoped<TokenService>();
        services.AddScoped<SecurityTransactions>();
        services.AddScoped<SecurityRepository>();
        services.AddScoped<SessionRepository>();
        services.AddScoped<AdminRepository>();
        services.AddScoped<ISessionsService, SessionsService>();
        services.AddScoped<IAdminService, AdminService>();
        services.AddScoped<SecurityAudit>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IMfaService, MfaService>();
        services.AddScoped<RefreshSessionService>();
        services.AddScoped<IRefreshSessionService>(provider => provider.GetRequiredService<RefreshSessionService>());
        services.AddScoped<MfaChallengeService>();
        services.AddScoped<IMfaChallengeService>(provider => provider.GetRequiredService<MfaChallengeService>());
        services.AddHostedService<DatabaseSeeder>();
    }

    public static void MapDevelopmentMail(this WebApplication app) =>
        app.MapGet("/api/dev/mail", (HttpContext context, LocalMailSink mail) =>
        {
            var remote = context.Connection.RemoteIpAddress;
            if (remote is null || !IPAddress.IsLoopback(remote.IsIPv4MappedToIPv6 ? remote.MapToIPv4() : remote)
                || !context.Request.IsHttps ||
                context.Request.Headers["Sec-Fetch-Site"].ToString() is not ("" or "same-origin" or "none"))
            {
                return Results.NotFound();
            }

            context.Response.Headers.CacheControl = "no-store";
            return Results.Ok(mail.Read());
        }).RequireAuthorization(SecurityPolicies.UsersManage).ExcludeFromDescription();

    private static RateLimitPartition<IPAddress> Limit(HttpContext context, int limit) =>
        RateLimitPartition.GetFixedWindowLimiter(context.Connection.RemoteIpAddress ?? IPAddress.None, _ => new()
        {
            PermitLimit = limit,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        });
}
