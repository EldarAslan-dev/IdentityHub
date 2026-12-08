using Api.Domain.Entities;
using Api.Domain.Enums;
using Api.Persistence;

namespace Api.Application.Services;

internal sealed class SecurityAudit(AppDbContext db, TimeProvider clock, IHttpContextAccessor http)
{
    public void Add(string action, Guid? actor, Guid? target, bool succeeded = true) =>
        db.AuditEvents.Add(new AuditEvent
        {
            ActorId = actor,
            TargetId = target,
            Action = action,
            Outcome = succeeded ? AuditOutcome.Succeeded : AuditOutcome.Failed,
            CreatedAt = clock.GetUtcNow(),
            CorrelationId = http.HttpContext?.TraceIdentifier ?? Guid.NewGuid().ToString("N")
        });
}
