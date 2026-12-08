using System.ComponentModel.DataAnnotations;

namespace Api.Application.DTOs.Admin;

public sealed record AdminUsersQuery([StringLength(100)] string? Search = null,
    [Range(1, 100_000)] int Page = 1, [Range(1, 100)] int PageSize = 20);
