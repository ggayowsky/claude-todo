using Todo.Api.Entities;

namespace Todo.Api.Domain;

public enum TaskStatusFilter
{
    All,
    Uncomplete,
    Complete,
    Overdue,
    Upcoming
}

public enum TaskSortBy
{
    Title,
    DueDate,
    CreatedAt
}

public enum SortDirection
{
    Asc,
    Desc
}

public record AuthResult(AppUser User, string Token);

public record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalItems)
{
    public int TotalPages => TotalItems == 0 ? 0 : (int)Math.Ceiling(TotalItems / (double)PageSize);
}

public record TaskListParams(
    int Page,
    int PageSize,
    string? Search,
    TaskStatusFilter Status,
    IReadOnlyList<string>? Tags,
    TaskSortBy SortBy,
    SortDirection SortDir
);

public record TagListParams(int Page, int PageSize, string? Search);
