using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Todo.Api.Data;
using Todo.Api.Dtos;
using Todo.Api.Entities;
using Xunit;

namespace Todo.Tests;

public class AuthTests : IClassFixture<TestApiFactory>, IAsyncLifetime
{
    private readonly TestApiFactory _factory;
    public AuthTests(TestApiFactory factory) { _factory = factory; }

    public async Task InitializeAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.ExecuteSqlRawAsync(
            "DELETE FROM TaskTags; DELETE FROM Tasks; DELETE FROM Tags; DELETE FROM Users;");
    }

    public Task DisposeAsync() => Task.CompletedTask;

    private async Task<T> ReadDbAsync<T>(Func<AppDbContext, Task<T>> query)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await query(db);
    }

    [Fact]
    public async Task Register_returns_token_and_persists_user_with_hashed_password()
    {
        var email = $"reg-{Guid.NewGuid()}@x.com";
        var api = new ApiClient(_factory.CreateClient());
        var auth = await api.RegisterAsync(email, "Password123!");

        auth.Token.Should().NotBeNullOrWhiteSpace();
        auth.Email.Should().Be(email);

        var user = await ReadDbAsync(db => db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email == email));
        user.Should().NotBeNull();
        user!.Email.Should().Be(email);
        user.PasswordHash.Should().NotBeNullOrWhiteSpace();
        user.PasswordHash.Should().NotBe("Password123!");
        BCrypt.Net.BCrypt.Verify("Password123!", user.PasswordHash).Should().BeTrue();
        user.CreatedAt.Should().BeCloseTo(DateTime.UtcNow, TimeSpan.FromMinutes(1));
    }

    [Fact]
    public async Task Register_duplicate_email_returns_409()
    {
        var email = $"dup-{Guid.NewGuid()}@x.com";
        var api = new ApiClient(_factory.CreateClient());
        await api.RegisterAsync(email);
        var second = await _factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest(email, "Password123!"));
        second.StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Register_rejects_empty_email()
    {
        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("", "Password123!"));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors.Should().ContainKey("Email");
        errors["Email"].Should().Contain("Email is required.");

        (await ReadDbAsync(db => db.Users.AsNoTracking().CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Register_rejects_invalid_email_format()
    {
        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("not-an-email", "Password123!"));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Email"].Should().Contain("Enter a valid email address.");

        (await ReadDbAsync(db => db.Users.AsNoTracking().CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Register_rejects_email_over_256_chars()
    {
        var longLocalPart = new string('a', 251);
        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest($"{longLocalPart}@x.com", "Password123!"));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Email"].Should().Contain("Email must be 256 characters or fewer.");

        (await ReadDbAsync(db => db.Users.AsNoTracking().CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Register_rejects_empty_password()
    {
        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest($"reg-{Guid.NewGuid()}@x.com", ""));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Password"].Should().Contain("Password is required.");

        (await ReadDbAsync(db => db.Users.AsNoTracking().CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Register_rejects_password_under_8_chars()
    {
        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest($"reg-{Guid.NewGuid()}@x.com", "short"));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Password"].Should().Contain("Password must be at least 8 characters.");

        (await ReadDbAsync(db => db.Users.AsNoTracking().CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Register_rejects_password_over_128_chars()
    {
        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest($"reg-{Guid.NewGuid()}@x.com", new string('a', 129)));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Password"].Should().Contain("Password must be 128 characters or fewer.");

        (await ReadDbAsync(db => db.Users.AsNoTracking().CountAsync())).Should().Be(0);
    }

[Fact]
    public async Task Login_with_correct_credentials_returns_token()
    {
        var email = $"login-{Guid.NewGuid()}@x.com";
        await new ApiClient(_factory.CreateClient()).RegisterAsync(email);

        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest(email, "Password123!"));
        resp.StatusCode.Should().Be(HttpStatusCode.OK);
        var auth = await resp.Content.ReadFromJsonAsync<AuthResponse>();
        auth!.Token.Should().NotBeNullOrWhiteSpace();
        auth.Email.Should().Be(email);
    }

    [Fact]
    public async Task Login_token_authorises_subsequent_requests()
    {
        var email = $"login-{Guid.NewGuid()}@x.com";
        await new ApiClient(_factory.CreateClient()).RegisterAsync(email);

        var loggedIn = new ApiClient(_factory.CreateClient());
        await loggedIn.LoginAsync(email);

        var tasks = await loggedIn.Http.GetAsync("/api/tasks");
        tasks.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Login_email_is_case_insensitive()
    {
        var email = $"mixed-{Guid.NewGuid()}@x.com";
        await new ApiClient(_factory.CreateClient()).RegisterAsync(email);

        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest(email.ToUpperInvariant(), "Password123!"));
        resp.StatusCode.Should().Be(HttpStatusCode.OK);
        var auth = await resp.Content.ReadFromJsonAsync<AuthResponse>();
        auth!.Email.Should().Be(email);
    }

    [Fact]
    public async Task Login_trims_surrounding_whitespace_on_email()
    {
        var email = $"trim-{Guid.NewGuid()}@x.com";
        await new ApiClient(_factory.CreateClient()).RegisterAsync(email);

        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest($"  {email}  ", "Password123!"));
        resp.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Login_wrong_password_returns_401()
    {
        var email = $"login-{Guid.NewGuid()}@x.com";
        var api = new ApiClient(_factory.CreateClient());
        await api.RegisterAsync(email);

        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest(email, "WrongPassword1!"));
        resp.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Login_unknown_email_returns_401()
    {
        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest($"nobody-{Guid.NewGuid()}@x.com", "Password123!"));
        resp.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Login_rejects_empty_email()
    {
        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest("", "Password123!"));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Email"].Should().Contain("Email is required.");
    }

    [Fact]
    public async Task Login_rejects_invalid_email_format()
    {
        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest("not-an-email", "Password123!"));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Email"].Should().Contain("Enter a valid email address.");
    }

    [Fact]
    public async Task Login_rejects_empty_password()
    {
        var resp = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest("foo@x.com", ""));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Password"].Should().Contain("Password is required.");
    }

    [Fact]
    public async Task Tasks_endpoint_requires_auth()
    {
        var resp = await _factory.CreateClient().GetAsync("/api/tasks");
        resp.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}
