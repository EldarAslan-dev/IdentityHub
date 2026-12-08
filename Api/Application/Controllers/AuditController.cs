using Api.Application.Common;
using Api.Application.DTOs.Admin;
using Api.Application.Services.Interfaces;
using Api.Infrastructure.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Api.Application.Controllers;

[Route("api/admin/audit")]
[Authorize(Policy = SecurityPolicies.AuditRead)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class AuditController(IAdminService admin) : ApiController
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] AuditQuery query, CancellationToken ct) =>
        Respond(await admin.AuditAsync(query, ct));
}
