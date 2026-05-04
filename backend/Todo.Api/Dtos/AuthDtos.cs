using Todo.Api.Domain;

namespace Todo.Api.Dtos;

public record RegisterRequest(string Email, string Password);
public record LoginRequest(string Email, string Password);

public record AuthResponse(string Token, string Email)
{
    public static AuthResponse FromResult(AuthResult r) => new(r.Token, r.User.Email);
}
