using Api.Domain.Enums;

namespace Api.Application.DTOs.Admin;

public sealed record AuditResponse(Guid Id, Guid? ActorId, Guid? TargetId, string Action, AuditOutcome Outcome,
    DateTimeOffset CreatedAt, string CorrelationId);
