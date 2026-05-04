namespace Todo.Api.Entities;

public class TodoTaskTag
{
    public int TaskId { get; set; }
    public TodoTask Task { get; set; } = null!;
    public int TagId { get; set; }
    public Tag Tag { get; set; } = null!;
}
