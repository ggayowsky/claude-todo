using Todo.Api.Entities;
using Todo.Api.Domain;

namespace Todo.Api.Dtos;

public record TaskResponse(
    int Id,
    string Title,
    string? Description,
    DateTime? DueDate,
    bool IsComplete,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    List<string> Tags
)
{
    public static TaskResponse FromEntity(TodoTask t) => new(
        t.Id,
        t.Title,
        t.Description,
        t.DueDate,
        t.IsComplete,
        t.CreatedAt,
        t.UpdatedAt,
        t.TaskTags.Select(tt => tt.Tag.Name).OrderBy(n => n).ToList()
    );
}

public record CreateTaskRequest(
    string Title,
    string? Description,
    DateTime? DueDate,
    List<string>? Tags
);

public record UpdateTaskRequest(
    string Title,
    string? Description,
    DateTime? DueDate,
    List<string>? Tags
);

public record ToggleCompleteRequest(bool IsComplete);

public record PagedResponse<T>(
    IReadOnlyList<T> Items,
    int Page,
    int PageSize,
    int TotalItems,
    int TotalPages
)
{
    public static PagedResponse<TOut> FromResult<TIn, TOut>(PagedResult<TIn> r, Func<TIn, TOut> map) =>
        new(r.Items.Select(map).ToList(), r.Page, r.PageSize, r.TotalItems, r.TotalPages);
}

public record TaskQuery(
    int Page = 1,
    int PageSize = 20,
    string? Search = null,
    TaskStatusFilter Status = TaskStatusFilter.All,
    List<string>? Tags = null,
    TaskSortBy SortBy = TaskSortBy.CreatedAt,
    SortDirection SortDir = SortDirection.Desc
)
{
    public TaskListParams ToParams() =>
        new(Page, PageSize, Search, Status, Tags, SortBy, SortDir);
}
