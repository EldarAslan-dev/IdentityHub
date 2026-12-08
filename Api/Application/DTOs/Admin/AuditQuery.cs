using System.ComponentModel.DataAnnotations;

namespace Api.Application.DTOs.Admin;

public sealed record AuditQuery(DateTimeOffset? From = null, DateTimeOffset? To = null,
    [StringLength(80)] string? Action = null, [Range(1, 100_000)] int Page = 1,
    [Range(1, 100)] int PageSize = 20);
