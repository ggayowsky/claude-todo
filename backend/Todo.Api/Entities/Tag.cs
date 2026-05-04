namespace Todo.Api.Entities;

public class Tag
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public AppUser User { get; set; } = null!;
    public string Name { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public List<TodoTaskTag> TaskTags { get; set; } = new();
}
