using Api.Application.Common;
using Api.Application.DTOs.Admin;
using Api.Application.Services.Interfaces;
using Api.Infrastructure.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Api.Application.Controllers;

[Route("api/admin/users")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class AdminUsersController(IAdminService admin) : ApiController
{
    [HttpGet]
    [Authorize(Policy = SecurityPolicies.UsersRead)]
    public async Task<IActionResult> List([FromQuery] AdminUsersQuery query, CancellationToken ct) =>
        Ok(await admin.UsersAsync(query, ct));

    [HttpPut("{id:guid}/roles")]
    [Authorize(Policy = SecurityPolicies.UsersManage)]
    public async Task<IActionResult> Update(Guid id, UpdateUserRolesRequest request, CancellationToken ct) =>
        Respond(await admin.UpdateUserRolesAsync(CurrentUser.Id(User), id, request, ct));
}
