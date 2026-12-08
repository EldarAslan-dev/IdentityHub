using Api.Application.Common;
using Api.Application.DTOs.Admin;
using Api.Application.Services.Interfaces;
using Api.Infrastructure.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Api.Application.Controllers;

[Route("api/admin/roles")]
[Authorize(Policy = SecurityPolicies.RolesManage)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class AdminRolesController(IAdminService admin) : ApiController
{
    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await admin.RolesAsync(ct));

    [HttpGet("{id:guid}/permissions")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) => Respond(await admin.RoleAsync(id, ct));

    [HttpPut("{id:guid}/permissions")]
    public async Task<IActionResult> Update(Guid id, UpdateRolePermissionsRequest request, CancellationToken ct) =>
        Respond(await admin.UpdatePermissionsAsync(CurrentUser.Id(User), id, request, ct));
}
