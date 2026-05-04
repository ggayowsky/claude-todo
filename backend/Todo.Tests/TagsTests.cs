using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Todo.Api.Data;
using Todo.Api.Dtos;
using Xunit;

namespace Todo.Tests;

public class TagsTests : IClassFixture<TestApiFactory>, IAsyncLifetime
{
    private readonly TestApiFactory _factory;
    public TagsTests(TestApiFactory factory) { _factory = factory; }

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

    private async Task<ApiClient> NewUserAsync(string prefix = "u")
    {
        var api = new ApiClient(_factory.CreateClient());
        await api.RegisterAsync($"{prefix}-{Guid.NewGuid()}@x.com");
        return api;
    }

    private static async Task SeedTagsAsync(ApiClient api, params string[] tagNames)
    {
        var resp = await api.Http.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest("seed", null, null, tagNames.ToList()));
        resp.EnsureSuccessStatusCode();
    }

    // --- Authorization ---

    [Fact]
    public async Task List_requires_auth()
    {
        var resp = await _factory.CreateClient().GetAsync("/api/tags");
        resp.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    // --- Validation / model binding ---

    [Fact]
    public async Task List_returns_400_when_page_is_not_an_integer()
    {
        var api = await NewUserAsync();
        var resp = await api.Http.GetAsync("/api/tags?page=abc");
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task List_returns_400_when_pageSize_is_not_an_integer()
    {
        var api = await NewUserAsync();
        var resp = await api.Http.GetAsync("/api/tags?pageSize=xyz");
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task List_clamps_page_below_one_to_one()
    {
        var api = await NewUserAsync();
        await SeedTagsAsync(api, "alpha");

        var zero = await api.Http.GetFromJsonAsync<PagedResponse<TagResponse>>("/api/tags?page=0");
        zero!.Page.Should().Be(1);
        zero.Items.Select(t => t.Name).Should().Equal("alpha");

        var negative = await api.Http.GetFromJsonAsync<PagedResponse<TagResponse>>("/api/tags?page=-5");
        negative!.Page.Should().Be(1);
        negative.Items.Select(t => t.Name).Should().Equal("alpha");
    }

    [Fact]
    public async Task List_clamps_pageSize_below_one_to_one()
    {
        var api = await NewUserAsync();
        await SeedTagsAsync(api, "alpha", "beta");

        var resp = await api.Http.GetFromJsonAsync<PagedResponse<TagResponse>>("/api/tags?pageSize=0");
        resp!.PageSize.Should().Be(1);
        resp.Items.Should().HaveCount(1);
        resp.TotalItems.Should().Be(2);
    }

    [Fact]
    public async Task List_clamps_pageSize_above_200_to_200()
    {
        var api = await NewUserAsync();
        await SeedTagsAsync(api, "alpha");

        var resp = await api.Http.GetFromJsonAsync<PagedResponse<TagResponse>>("/api/tags?pageSize=999");
        resp!.PageSize.Should().Be(200);
    }

    // --- Happy path: JSON shape + DB consistency ---

    [Fact]
    public async Task List_returns_empty_paged_response_for_user_with_no_tags()
    {
        var api = await NewUserAsync();
        var resp = await api.Http.GetFromJsonAsync<PagedResponse<TagResponse>>("/api/tags");

        resp.Should().NotBeNull();
        resp!.Items.Should().BeEmpty();
        resp.Page.Should().Be(1);
        resp.PageSize.Should().Be(50);
        resp.TotalItems.Should().Be(0);
        resp.TotalPages.Should().Be(0);
    }

    [Fact]
    public async Task List_returns_user_tags_alphabetically()
    {
        var api = await NewUserAsync();
        await SeedTagsAsync(api, "charlie", "alpha", "bravo");

        var resp = await api.Http.GetFromJsonAsync<PagedResponse<TagResponse>>("/api/tags");

        resp.Should().NotBeNull();
        resp!.Page.Should().Be(1);
        resp.PageSize.Should().Be(50);
        resp.TotalItems.Should().Be(3);
        resp.TotalPages.Should().Be(1);
        resp.Items.Should().HaveCount(3);
        resp.Items.Select(t => t.Name).Should().Equal("alpha", "bravo", "charlie");
        resp.Items.Should().OnlyContain(t => t.Id > 0);
    }

    [Fact]
    public async Task List_filters_by_search_case_insensitive()
    {
        var api = await NewUserAsync();
        await SeedTagsAsync(api, "Home", "Homework", "Office", "Outdoors");

        var resp = await api.Http.GetFromJsonAsync<PagedResponse<TagResponse>>("/api/tags?search=HOM");
        resp!.TotalItems.Should().Be(2);
        resp.Items.Select(t => t.Name).Should().BeEquivalentTo(new[] { "Home", "Homework" });
    }

    [Fact]
    public async Task List_paginates_correctly_across_pages()
    {
        var api = await NewUserAsync();
        var first = Enumerable.Range(1, 12).Select(i => $"t{i:D2}").ToArray();
        var second = Enumerable.Range(13, 13).Select(i => $"t{i:D2}").ToArray();
        await SeedTagsAsync(api, first);
        await SeedTagsAsync(api, second);

        var p1 = await api.Http.GetFromJsonAsync<PagedResponse<TagResponse>>("/api/tags?page=1&pageSize=10");
        p1!.Items.Should().HaveCount(10);
        p1.Items.Select(t => t.Name).Should().Equal(
            "t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09", "t10");
        p1.Page.Should().Be(1);
        p1.TotalItems.Should().Be(25);
        p1.TotalPages.Should().Be(3);

        var p3 = await api.Http.GetFromJsonAsync<PagedResponse<TagResponse>>("/api/tags?page=3&pageSize=10");
        p3!.Items.Should().HaveCount(5);
        p3.Items.Select(t => t.Name).Should().Equal("t21", "t22", "t23", "t24", "t25");
    }

    // --- User scoping ---

    [Fact]
    public async Task List_does_not_return_other_users_tags()
    {
        var alice = await NewUserAsync("alice");
        var bob = await NewUserAsync("bob");

        await SeedTagsAsync(alice, "alpha", "beta");
        await SeedTagsAsync(bob, "charlie");

        var aliceTags = await alice.Http.GetFromJsonAsync<PagedResponse<TagResponse>>("/api/tags");
        aliceTags!.Items.Select(t => t.Name).Should().BeEquivalentTo(new[] { "alpha", "beta" });
        aliceTags.TotalItems.Should().Be(2);

        var bobTags = await bob.Http.GetFromJsonAsync<PagedResponse<TagResponse>>("/api/tags");
        bobTags!.Items.Select(t => t.Name).Should().BeEquivalentTo(new[] { "charlie" });
        bobTags.TotalItems.Should().Be(1);
    }
}
