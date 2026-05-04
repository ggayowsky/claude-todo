using System.Net.Http.Headers;
using System.Net.Http.Json;
using Todo.Api.Dtos;

namespace Todo.Tests;

public class ApiClient
{
    public HttpClient Http { get; }
    public string? Token { get; private set; }

    public ApiClient(HttpClient http) { Http = http; }

    public async Task<AuthResponse> RegisterAsync(string email, string password = "Password123!")
    {
        var resp = await Http.PostAsJsonAsync("/api/auth/register", new RegisterRequest(email, password));
        resp.EnsureSuccessStatusCode();
        var auth = await resp.Content.ReadFromJsonAsync<AuthResponse>();
        SetToken(auth!.Token);
        return auth;
    }

    public async Task<AuthResponse> LoginAsync(string email, string password = "Password123!")
    {
        var resp = await Http.PostAsJsonAsync("/api/auth/login", new LoginRequest(email, password));
        resp.EnsureSuccessStatusCode();
        var auth = await resp.Content.ReadFromJsonAsync<AuthResponse>();
        SetToken(auth!.Token);
        return auth;
    }

    public void SetToken(string token)
    {
        Token = token;
        Http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    }

    public void ClearToken()
    {
        Token = null;
        Http.DefaultRequestHeaders.Authorization = null;
    }
}
