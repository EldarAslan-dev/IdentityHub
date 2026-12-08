namespace Api.Persistence.Repositories.Interfaces;

public interface IGenericRepository<T> where T : class
{
    ValueTask<T?> GetByIdAsync(Guid id, CancellationToken cancellationToken);
    void Add(T entity);
}
