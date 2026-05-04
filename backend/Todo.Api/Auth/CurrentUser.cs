using System.Security.Claims;

namespace Todo.Api.Auth;

public interface ICurrentUser
{
    int UserId { get; }
}

public class CurrentUser : ICurrentUser
{
    public int UserId { get; }

    public CurrentUser(IHttpContextAccessor accessor)
    {
        var idStr = accessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier);
        UserId = int.TryParse(idStr, out var id) ? id : 0;
    }
}
