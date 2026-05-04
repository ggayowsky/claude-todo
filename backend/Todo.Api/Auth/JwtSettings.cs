namespace Todo.Api.Auth;

public class JwtSettings
{
    public string Issuer { get; set; } = "todo-api";
    public string Audience { get; set; } = "todo-app";
    public string Key { get; set; } = string.Empty;
    public int ExpiryHours { get; set; } = 24;
}
