using Todo.Api.Entities;
using Todo.Api.Domain;

namespace Todo.Api.Dtos;

public record TagResponse(int Id, string Name)
{
    public static TagResponse FromEntity(Tag t) => new(t.Id, t.Name);
}

public record TagQuery(int Page = 1, int PageSize = 50, string? Search = null)
{
    public TagListParams ToParams() => new(Page, PageSize, Search);
}
