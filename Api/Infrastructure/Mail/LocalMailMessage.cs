namespace Api.Infrastructure.Mail;

internal sealed record LocalMailMessage(Guid UserId, string Purpose, string Token, DateTimeOffset ExpiresAt);
