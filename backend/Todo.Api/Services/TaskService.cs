using Microsoft.EntityFrameworkCore;
using Todo.Api.Auth;
using Todo.Api.Data;
using Todo.Api.Domain;
using Todo.Api.Entities;
using Todo.Api.Exceptions;

namespace Todo.Api.Services;

/// <summary>
/// Owns the lifecycle of a user's todo tasks: listing, retrieval, creation, mutation, and deletion.
/// </summary>
public interface ITaskService
{
    /// <summary>
    /// Returns a paged slice of the current user's tasks, applying the optional search, status filter,
    /// tag filter, and sort.
    /// </summary>
    Task<PagedResult<TodoTask>> ListAsync(TaskListParams p, CancellationToken ct);

    /// <summary>
    /// Loads a single task.
    /// </summary>
    /// <exception cref="Exceptions.NotFoundException">Thrown when no task with the given id exists for the current user.</exception>
    Task<TodoTask> GetAsync(int id, CancellationToken ct);

    /// <summary>
    /// Creates a new task for the current user. Newly-seen tag names are added to the user's tag catalogue;
    /// previously-seen names reuse the existing tag.
    /// </summary>
    Task<TodoTask> CreateAsync(string title, string? description, DateTime? dueDate, IEnumerable<string> tagNames, CancellationToken ct);

    /// <summary>
    /// Replaces the editable fields (title, description, due date, tags) of an existing task. Tag changes
    /// are diffed against the current set; new tag names are created on the fly.
    /// </summary>
    /// <exception cref="Exceptions.NotFoundException">Thrown when no task with the given id exists for the current user.</exception>
    Task<TodoTask> UpdateAsync(int id, string title, string? description, DateTime? dueDate, IEnumerable<string> tagNames, CancellationToken ct);

    /// <summary>
    /// Sets the completion flag on a task and stamps <c>UpdatedAt</c>.
    /// </summary>
    /// <exception cref="Exceptions.NotFoundException">Thrown when no task with the given id exists for the current user.</exception>
    Task<TodoTask> SetCompleteAsync(int id, bool complete, CancellationToken ct);

    /// <summary>
    /// Permanently removes a task.
    /// </summary>
    /// <exception cref="Exceptions.NotFoundException">Thrown when no task with the given id exists for the current user.</exception>
    Task DeleteAsync(int id, CancellationToken ct);
}

/// <summary>
/// Default <see cref="ITaskService"/> implementation. Reads and writes through <see cref="Data.AppDbContext"/>,
/// scopes every query by the current authenticated user via <see cref="Auth.ICurrentUser"/>.
/// </summary>
public class TaskService : ITaskService
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _user;
    private readonly ITagService _tags;

    public TaskService(AppDbContext db, ICurrentUser user, ITagService tags)
    {
        _db = db;
        _user = user;
        _tags = tags;
    }

    public async Task<PagedResult<TodoTask>> ListAsync(TaskListParams p, CancellationToken ct)
    {
        var page = Math.Max(1, p.Page);
        var pageSize = Math.Clamp(p.PageSize, 1, 100);

        var query = _db.Tasks.AsNoTracking().Where(t => t.UserId == _user.UserId);

        if (!string.IsNullOrWhiteSpace(p.Search))
        {
            var s = p.Search.Trim().ToLower();
            query = query.Where(t =>
                t.Title.ToLower().Contains(s) ||
                (t.Description != null && t.Description.ToLower().Contains(s)));
        }

        var now = DateTime.UtcNow;
        query = p.Status switch
        {
            TaskStatusFilter.Complete => query.Where(t => t.IsComplete),
            TaskStatusFilter.Uncomplete => query.Where(t => !t.IsComplete),
            TaskStatusFilter.Overdue => query.Where(t => !t.IsComplete && t.DueDate != null && t.DueDate < now),
            TaskStatusFilter.Upcoming => query.Where(t => !t.IsComplete && t.DueDate != null && t.DueDate >= now),
            _ => query
        };

        if (p.Tags is { Count: > 0 })
        {
            var lowered = p.Tags.Select(t => t.ToLower()).ToList();
            query = query.Where(t => t.TaskTags.Any(tt => lowered.Contains(tt.Tag.Name.ToLower())));
        }

        query = (p.SortBy, p.SortDir) switch
        {
            (TaskSortBy.Title, SortDirection.Asc) => query.OrderBy(t => t.Title.ToLower()),
            (TaskSortBy.Title, SortDirection.Desc) => query.OrderByDescending(t => t.Title.ToLower()),
            (TaskSortBy.DueDate, SortDirection.Asc) => query.OrderBy(t => t.DueDate == null).ThenBy(t => t.DueDate),
            (TaskSortBy.DueDate, SortDirection.Desc) => query.OrderBy(t => t.DueDate == null).ThenByDescending(t => t.DueDate),
            (TaskSortBy.CreatedAt, SortDirection.Asc) => query.OrderBy(t => t.CreatedAt),
            _ => query.OrderByDescending(t => t.CreatedAt)
        };

        var total = await query.CountAsync(ct);
        var items = await query
            .Include(t => t.TaskTags).ThenInclude(tt => tt.Tag)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return new PagedResult<TodoTask>(items, page, pageSize, total);
    }

    public async Task<TodoTask> GetAsync(int id, CancellationToken ct) => await LoadAsync(id, ct);

    public async Task<TodoTask> CreateAsync(string title, string? description, DateTime? dueDate, IEnumerable<string> tagNames, CancellationToken ct)
    {
        var task = new TodoTask
        {
            UserId = _user.UserId,
            Title = title.Trim(),
            Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim(),
            DueDate = dueDate,
            IsComplete = false,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        var tags = await _tags.EnsureTagsAsync(tagNames, ct);
        foreach (var tag in tags)
            task.TaskTags.Add(new TodoTaskTag { Tag = tag });

        _db.Tasks.Add(task);
        await _db.SaveChangesAsync(ct);
        return task;
    }

    public async Task<TodoTask> UpdateAsync(int id, string title, string? description, DateTime? dueDate, IEnumerable<string> tagNames, CancellationToken ct)
    {
        var task = await LoadAsync(id, ct);
        task.Title = title.Trim();
        task.Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        task.DueDate = dueDate;
        task.UpdatedAt = DateTime.UtcNow;

        var tags = await _tags.EnsureTagsAsync(tagNames, ct);
        var desiredIds = tags.Select(t => t.Id).ToHashSet();
        task.TaskTags.RemoveAll(tt => !desiredIds.Contains(tt.TagId));
        var existingIds = task.TaskTags.Select(tt => tt.TagId).ToHashSet();
        foreach (var tag in tags.Where(t => !existingIds.Contains(t.Id)))
            task.TaskTags.Add(new TodoTaskTag { TagId = tag.Id });

        await _db.SaveChangesAsync(ct);
        return task;
    }

    public async Task<TodoTask> SetCompleteAsync(int id, bool complete, CancellationToken ct)
    {
        var task = await LoadAsync(id, ct);
        task.IsComplete = complete;
        task.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return task;
    }

    public async Task DeleteAsync(int id, CancellationToken ct)
    {
        var task = await LoadAsync(id, ct);
        _db.Tasks.Remove(task);
        await _db.SaveChangesAsync(ct);
    }

    private async Task<TodoTask> LoadAsync(int id, CancellationToken ct)
    {
        var task = await _db.Tasks
            .Include(t => t.TaskTags).ThenInclude(tt => tt.Tag)
            .FirstOrDefaultAsync(t => t.Id == id && t.UserId == _user.UserId, ct);
        return task ?? throw new NotFoundException($"Task {id} not found.");
    }
}
