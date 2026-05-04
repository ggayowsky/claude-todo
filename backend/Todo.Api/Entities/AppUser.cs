namespace Todo.Api.Entities;

public class AppUser
{
    public int Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public List<TodoTask> Tasks { get; set; } = new();
    public List<Tag> Tags { get; set; } = new();
}
