namespace Api.Infrastructure.Mail;

internal sealed class LocalMailSink(TimeProvider clock)
{
    private const int MaxMessages = 64;
    private readonly Queue<LocalMailMessage> messages = new();
    private readonly object gate = new();

    public void Deliver(Guid userId, string purpose, string token)
    {
        lock (gate)
        {
            Prune();
            if (messages.Count >= MaxMessages)
            {
                messages.Dequeue();
            }

            messages.Enqueue(new(userId, purpose, token, clock.GetUtcNow().AddMinutes(30)));
        }
    }

    public LocalMailMessage[] Read()
    {
        lock (gate)
        {
            Prune();
            return messages.ToArray();
        }
    }

    private void Prune()
    {
        while (messages.TryPeek(out var message) && message.ExpiresAt <= clock.GetUtcNow())
        {
            messages.Dequeue();
        }
    }
}
