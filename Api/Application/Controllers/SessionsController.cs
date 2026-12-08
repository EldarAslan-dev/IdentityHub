using Api.Application.Common;
using Api.Application.DTOs.Auth;
using Api.Application.DTOs.Sessions;
using Api.Application.Services.Interfaces;
using Api.Infrastructure.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Api.Application.Controllers;

[Route("api")]
[Authorize(Policy = SecurityPolicies.MemberOrAdmin)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class SessionsController(ISessionsService sessions) : ApiController
{
    [HttpGet("me")]
    [ProducesResponseType<ProfileResponse>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Me(CancellationToken ct) =>
        Respond(await sessions.ProfileAsync(CurrentUser.Id(User), ct));

    [HttpGet("sessions")]
    [ProducesResponseType<SessionResponse[]>(StatusCodes.Status200OK)]
    public async Task<IActionResult> List(CancellationToken ct) =>
        Ok(await sessions.ListAsync(CurrentUser.Id(User), CurrentUser.FamilyId(User), ct));

    [HttpDelete("sessions/{id:guid}")]
    public async Task<IActionResult> Revoke(Guid id, CancellationToken ct) =>
        Respond(await sessions.RevokeAsync(CurrentUser.Id(User), id, ct));
}
