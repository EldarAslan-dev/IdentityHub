using Api.Persistence.Repositories.Interfaces;

namespace Api.Persistence.Repositories;

public class GenericRepository<T>(AppDbContext db) : IGenericRepository<T> where T : class
{
    public ValueTask<T?> GetByIdAsync(Guid id, CancellationToken cancellationToken) =>
        db.Set<T>().FindAsync([id], cancellationToken);

    public void Add(T entity) => db.Set<T>().Add(entity);
}
