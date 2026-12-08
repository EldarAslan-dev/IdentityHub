using Api.Application.Common;
using Api.Application.DTOs.Auth;
using Api.Application.Services;
using Api.Application.Services.Interfaces;
using Api.Infrastructure.Authentication;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Api.Application.Controllers;

[Route("api/auth")]
[EnableRateLimiting(SecurityDefaults.AuthLimit)]
[RequestSizeLimit(16 * 1024)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class AuthController(IAuthService auth, IRefreshSessionService sessions, IMfaService mfa,
    IMfaChallengeService challenges, IAntiforgery antiforgery) : ApiController
{
    [HttpGet("csrf")]
    [TypeFilter<BrowserSecurityFilter>]
    public IActionResult Csrf() => Ok(new { requestToken = antiforgery.GetAndStoreTokens(HttpContext).RequestToken });

    [HttpPost("register")]
    [ProducesResponseType<RegisterResponse>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Register(RegisterRequest request, CancellationToken ct)
    {
        var result = await auth.RegisterAsync(request, ct);
        return result.Succeeded ? Created("/api/me", result.Value) : Respond(result);
    }

    [HttpPost("login")]
    [TypeFilter<BrowserSecurityFilter>]
    public async Task<IActionResult> Login(LoginRequest request, CancellationToken ct) =>
        Complete(await auth.LoginAsync(request, Device, ct));

    [HttpPost("verify-email")]
    public async Task<IActionResult> VerifyEmail(VerifyEmailRequest request, CancellationToken ct) =>
        Respond(await auth.VerifyAsync(request, ct));

    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest request, CancellationToken ct)
    {
        await auth.ForgotAsync(request, ct);
        return Accepted();
    }

    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request, CancellationToken ct) =>
        Respond(await auth.ResetAsync(request, ct));

    [HttpPost("refresh")]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    [TypeFilter<BrowserSecurityFilter>]
    public async Task<IActionResult> Refresh(CancellationToken ct) =>
        Complete(await sessions.RotateAsync(RefreshCookie.Read(Request), Device, ct));

    [HttpPost("logout")]
    [TypeFilter<BrowserSecurityFilter>]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        await sessions.LogoutAsync(RefreshCookie.Read(Request), ct);
        RefreshCookie.Clear(Response);
        return NoContent();
    }

    [Authorize(Policy = SecurityPolicies.MemberOrAdmin)]
    [HttpPost("mfa/setup")]
    [ProducesResponseType<MfaSetupResponse>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Setup(MfaSetupRequest request, CancellationToken ct) =>
        Respond(await mfa.SetupAsync(CurrentUser.Id(User), request, ct));

    [Authorize(Policy = SecurityPolicies.MemberOrAdmin)]
    [HttpPost("mfa/confirm")]
    [ProducesResponseType<MfaConfirmResponse>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Confirm(MfaConfirmRequest request, CancellationToken ct) =>
        Respond(await mfa.ConfirmAsync(CurrentUser.Id(User), request, ct));

    [HttpPost("mfa/challenge")]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    [TypeFilter<BrowserSecurityFilter>]
    public async Task<IActionResult> ChallengeMfa(MfaChallengeRequest request, CancellationToken ct) =>
        Complete(await challenges.CompleteAsync(request, Device, ct));

    [Authorize(Policy = SecurityPolicies.MemberOrAdmin)]
    [HttpPost("mfa/disable")]
    public async Task<IActionResult> Disable(MfaDisableRequest request, CancellationToken ct) =>
        Respond(await mfa.DisableAsync(CurrentUser.Id(User), request, ct));

    private string Device => Request.Headers.UserAgent.ToString();

    private IActionResult Complete(Result<AuthGrant> result)
    {
        if (result.Value is not { } grant)
        {
            return Respond(result);
        }

        if (grant.ChallengeToken is string challenge)
        {
            return Ok(new MfaRequiredResponse(true, challenge));
        }

        if (grant.RefreshToken is not string token || grant.RefreshExpiresAt is not DateTimeOffset expiry ||
            grant.Response is null)
        {
            throw new InvalidOperationException("Missing committed session grant.");
        }

        RefreshCookie.Set(Response, token, expiry);
        return Ok(grant.Response);
    }
}
