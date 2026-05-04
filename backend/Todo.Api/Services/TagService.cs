using Microsoft.EntityFrameworkCore;
using Todo.Api.Auth;
using Todo.Api.Data;
using Todo.Api.Domain;
using Todo.Api.Entities;

namespace Todo.Api.Services;

/// <summary>
/// Manages the per-user catalogue of tags used to label tasks.
/// </summary>
public interface ITagService
{
    /// <summary>
    /// Returns a paged, alphabetically-sorted list of the current user's tags, optionally filtered by a
    /// case-insensitive substring match on the tag name.
    /// </summary>
    Task<PagedResult<Tag>> ListAsync(TagListParams p, CancellationToken ct);

    /// <summary>
    /// Resolves the supplied tag names to <see cref="Tag"/> entities for the current user, creating any that
    /// do not yet exist.
    /// </summary>
    Task<List<Tag>> EnsureTagsAsync(IEnumerable<string> names, CancellationToken ct);
}

/// <summary>
/// Default <see cref="ITagService"/> implementation. Reads and writes through <see cref="Data.AppDbContext"/>,
/// scoping every operation to the current authenticated user via <see cref="Auth.ICurrentUser"/>.
/// </summary>
public class TagService : ITagService
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _user;

    public TagService(AppDbContext db, ICurrentUser user)
    {
        _db = db;
        _user = user;
    }

    public async Task<PagedResult<Tag>> ListAsync(TagListParams p, CancellationToken ct)
    {
        var page = Math.Max(1, p.Page);
        var pageSize = Math.Clamp(p.PageSize, 1, 200);

        var query = _db.Tags.AsNoTracking().Where(t => t.UserId == _user.UserId);
        if (!string.IsNullOrWhiteSpace(p.Search))
        {
            var s = p.Search.Trim().ToLower();
            query = query.Where(t => t.Name.ToLower().Contains(s));
        }

        var total = await query.CountAsync(ct);
        var items = await query.OrderBy(t => t.Name)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return new PagedResult<Tag>(items, page, pageSize, total);
    }

    public async Task<List<Tag>> EnsureTagsAsync(IEnumerable<string> names, CancellationToken ct)
    {
        var normalized = names
            .Select(n => n.Trim())
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .GroupBy(n => n.ToLowerInvariant())
            .Select(g => g.First())
            .ToList();

        if (normalized.Count == 0) return new List<Tag>();

        var lowered = normalized.Select(n => n.ToLowerInvariant()).ToList();
        var existing = await _db.Tags
            .Where(t => t.UserId == _user.UserId && lowered.Contains(t.Name.ToLower()))
            .ToListAsync(ct);

        var existingLower = existing.Select(t => t.Name.ToLowerInvariant()).ToHashSet();
        var toCreate = normalized
            .Where(n => !existingLower.Contains(n.ToLowerInvariant()))
            .Select(n => new Tag { Name = n, UserId = _user.UserId, CreatedAt = DateTime.UtcNow })
            .ToList();

        if (toCreate.Count > 0)
        {
            _db.Tags.AddRange(toCreate);
            await _db.SaveChangesAsync(ct);
        }

        return existing.Concat(toCreate).ToList();
    }
}
