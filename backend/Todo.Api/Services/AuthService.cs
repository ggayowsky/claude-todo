using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Todo.Api.Auth;
using Todo.Api.Data;
using Todo.Api.Domain;
using Todo.Api.Entities;
using Todo.Api.Exceptions;

namespace Todo.Api.Services;

/// <summary>
/// Handles user identity: account creation, credential verification, and JWT issuance.
/// </summary>
public interface IAuthService
{
    /// <summary>
    /// Creates a new user account with the given email and password and returns a signed JWT for the new user.
    /// </summary>
    /// <exception cref="Exceptions.ConflictException">Thrown when the email is already registered.</exception>
    Task<AuthResult> RegisterAsync(string email, string password, CancellationToken ct);

    /// <summary>
    /// Verifies the email/password pair and returns a signed JWT on success.
    /// </summary>
    /// <exception cref="Exceptions.UnauthorizedException">Thrown when the email is unknown or the password does not match.</exception>
    Task<AuthResult> LoginAsync(string email, string password, CancellationToken ct);
}

/// <summary>
/// Default <see cref="IAuthService"/> implementation backed by <see cref="Data.AppDbContext"/> and
/// <see cref="Auth.JwtSettings"/>. Hashes passwords with BCrypt and signs tokens with HMAC-SHA256.
/// </summary>
public class AuthService : IAuthService
{
    private readonly AppDbContext _db;
    private readonly JwtSettings _jwt;

    public AuthService(AppDbContext db, IOptions<JwtSettings> jwt)
    {
        _db = db;
        _jwt = jwt.Value;
    }

    public async Task<AuthResult> RegisterAsync(string email, string password, CancellationToken ct)
    {
        var normalized = email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email == normalized, ct))
            throw new ConflictException("Email is already registered.");

        var user = new AppUser
        {
            Email = normalized,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
            CreatedAt = DateTime.UtcNow
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync(ct);

        return new AuthResult(user, GenerateToken(user));
    }

    public async Task<AuthResult> LoginAsync(string email, string password, CancellationToken ct)
    {
        var normalized = email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == normalized, ct)
            ?? throw new UnauthorizedException("Invalid credentials.");

        if (!BCrypt.Net.BCrypt.Verify(password, user.PasswordHash))
            throw new UnauthorizedException("Invalid credentials.");

        return new AuthResult(user, GenerateToken(user));
    }

    private string GenerateToken(AppUser user)
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Email, user.Email)
        };
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.Key));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: _jwt.Issuer,
            audience: _jwt.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddHours(_jwt.ExpiryHours),
            signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
