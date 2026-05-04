using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Todo.Api.Data;
using Todo.Api.Dtos;
using Xunit;

namespace Todo.Tests;

public class TasksTests : IClassFixture<TestApiFactory>, IAsyncLifetime
{
    private readonly TestApiFactory _factory;
    public TasksTests(TestApiFactory factory) { _factory = factory; }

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

    private static async Task<TaskResponse> CreateTaskAsync(
        ApiClient api, string title, DateTime? due = null, string? description = "desc", params string[] tags)
    {
        var resp = await api.Http.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest(title, description, due, tags.ToList()));
        resp.EnsureSuccessStatusCode();
        return (await resp.Content.ReadFromJsonAsync<TaskResponse>())!;
    }

    [Theory]
    [InlineData("GET", "/api/tasks")]
    [InlineData("GET", "/api/tasks/1")]
    [InlineData("POST", "/api/tasks")]
    [InlineData("PUT", "/api/tasks/1")]
    [InlineData("PATCH", "/api/tasks/1/complete")]
    [InlineData("DELETE", "/api/tasks/1")]
    public async Task Endpoint_requires_auth(string method, string path)
    {
        var client = _factory.CreateClient();
        var req = new HttpRequestMessage(new HttpMethod(method), path);
        if (method is "POST" or "PUT" or "PATCH")
            req.Content = JsonContent.Create(new { title = "x", isComplete = true });
        var resp = await client.SendAsync(req);
        resp.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Create_returns_201_with_full_response_and_persists_row_with_tags()
    {
        var api = await NewUserAsync();
        var due = DateTime.UtcNow.AddDays(2);
        var resp = await api.Http.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest("Buy milk", "2L", due, new() { "home", "shopping" }));

        resp.StatusCode.Should().Be(HttpStatusCode.Created);
        var created = (await resp.Content.ReadFromJsonAsync<TaskResponse>())!;
        created.Id.Should().BeGreaterThan(0);
        created.Title.Should().Be("Buy milk");
        created.Description.Should().Be("2L");
        created.DueDate.Should().BeCloseTo(due, TimeSpan.FromSeconds(2));
        created.IsComplete.Should().BeFalse();
        created.Tags.Should().Equal("home", "shopping");

        var dbTask = await ReadDbAsync(db => db.Tasks.AsNoTracking()
            .Include(t => t.TaskTags).ThenInclude(tt => tt.Tag)
            .FirstAsync(t => t.Id == created.Id));
        dbTask.Title.Should().Be("Buy milk");
        dbTask.Description.Should().Be("2L");
        dbTask.IsComplete.Should().BeFalse();
        dbTask.TaskTags.Select(tt => tt.Tag.Name).Should().BeEquivalentTo(new[] { "home", "shopping" });
    }

    [Fact]
    public async Task Create_rejects_empty_title()
    {
        var api = await NewUserAsync();
        var resp = await api.Http.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest("", null, null, null));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Title"].Should().Contain("Title is required.");

        (await ReadDbAsync(db => db.Tasks.AsNoTracking().CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Create_rejects_title_over_200_chars()
    {
        var api = await NewUserAsync();
        var resp = await api.Http.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest(new string('a', 201), null, null, null));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Title"].Should().Contain("Title must be 200 characters or fewer.");

        (await ReadDbAsync(db => db.Tasks.AsNoTracking().CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Create_rejects_description_over_2000_chars()
    {
        var api = await NewUserAsync();
        var resp = await api.Http.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest("ok", new string('a', 2001), null, null));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Description"].Should().Contain("Description must be 2000 characters or fewer.");

        (await ReadDbAsync(db => db.Tasks.AsNoTracking().CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Create_rejects_blank_tag()
    {
        var api = await NewUserAsync();
        var resp = await api.Http.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest("ok", null, null, new() { "valid", "" }));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors.Keys.Should().Contain(k => k.StartsWith("Tags"));
        errors.Values.SelectMany(v => v).Should().Contain("Tags cannot be blank.");

        (await ReadDbAsync(db => db.Tasks.AsNoTracking().CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Create_rejects_tag_over_50_chars()
    {
        var api = await NewUserAsync();
        var resp = await api.Http.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest("ok", null, null, new() { new string('a', 51) }));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors.Values.SelectMany(v => v).Should().Contain("Each tag must be 50 characters or fewer.");

        (await ReadDbAsync(db => db.Tasks.AsNoTracking().CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Create_rejects_more_than_20_tags()
    {
        var api = await NewUserAsync();
        var tooMany = Enumerable.Range(1, 21).Select(i => $"t{i}").ToList();
        var resp = await api.Http.PostAsJsonAsync("/api/tasks",
            new CreateTaskRequest("ok", null, null, tooMany));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Tags"].Should().Contain("A task can have at most 20 tags.");

        (await ReadDbAsync(db => db.Tasks.AsNoTracking().CountAsync())).Should().Be(0);
    }

    [Fact]
    public async Task Update_persists_changes_to_db()
    {
        var api = await NewUserAsync();
        var task = await CreateTaskAsync(api, "Old", null, "olddesc", "a", "b");

        var due = DateTime.UtcNow.AddDays(3);
        var resp = await api.Http.PutAsJsonAsync($"/api/tasks/{task.Id}",
            new UpdateTaskRequest("New", "newdesc", due, new() { "b", "c" }));
        resp.EnsureSuccessStatusCode();
        var updated = (await resp.Content.ReadFromJsonAsync<TaskResponse>())!;

        updated.Title.Should().Be("New");
        updated.Description.Should().Be("newdesc");
        updated.DueDate.Should().BeCloseTo(due, TimeSpan.FromSeconds(2));
        updated.Tags.Should().Equal("b", "c");

        var stored = await ReadDbAsync(db => db.Tasks.AsNoTracking()
            .Include(t => t.TaskTags).ThenInclude(tt => tt.Tag)
            .FirstAsync(t => t.Id == task.Id));
        stored.Title.Should().Be("New");
        stored.Description.Should().Be("newdesc");
        stored.TaskTags.Select(tt => tt.Tag.Name).Should().BeEquivalentTo(new[] { "b", "c" });
    }


    [Fact]
    public async Task Update_returns_404_when_task_belongs_to_another_user()
    {
        var alice = await NewUserAsync("alice");
        var bob = await NewUserAsync("bob");
        var aliceTask = await CreateTaskAsync(alice, "Alice original", null, "origdesc", "a");

        var resp = await bob.Http.PutAsJsonAsync($"/api/tasks/{aliceTask.Id}",
            new UpdateTaskRequest("Bob hijack", "evil", null, new() { "x" }));
        resp.StatusCode.Should().Be(HttpStatusCode.NotFound);

        var stored = await ReadDbAsync(db => db.Tasks.AsNoTracking()
            .Include(t => t.TaskTags).ThenInclude(tt => tt.Tag)
            .FirstAsync(t => t.Id == aliceTask.Id));
        stored.Title.Should().Be("Alice original");
        stored.Description.Should().Be("origdesc");
        stored.TaskTags.Select(tt => tt.Tag.Name).Should().Equal("a");
    }

    [Fact]
    public async Task Update_rejects_empty_title_and_does_not_modify_db()
    {
        var api = await NewUserAsync();
        var task = await CreateTaskAsync(api, "Original");

        var resp = await api.Http.PutAsJsonAsync($"/api/tasks/{task.Id}",
            new UpdateTaskRequest("", null, null, null));
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var errors = await resp.ReadErrorsAsync();
        errors["Title"].Should().Contain("Title is required.");

        var stored = await ReadDbAsync(db => db.Tasks.AsNoTracking().FirstAsync(t => t.Id == task.Id));
        stored.Title.Should().Be("Original");
    }


    [Fact]
    public async Task Get_returns_task_with_expected_shape()
    {
        var api = await NewUserAsync();
        var due = DateTime.UtcNow.AddDays(1);
        var created = await CreateTaskAsync(api, "Alpha", due, "desc", "x");

        var resp = await api.Http.GetFromJsonAsync<TaskResponse>($"/api/tasks/{created.Id}");

        resp.Should().NotBeNull();
        resp!.Id.Should().Be(created.Id);
        resp.Title.Should().Be("Alpha");
        resp.Description.Should().Be("desc");
        resp.DueDate.Should().BeCloseTo(due, TimeSpan.FromSeconds(2));
        resp.IsComplete.Should().BeFalse();
        resp.Tags.Should().Equal("x");
    }

    [Fact]
    public async Task Get_returns_404_for_missing_id()
    {
        var api = await NewUserAsync();
        var resp = await api.Http.GetAsync("/api/tasks/9999");
        resp.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Get_returns_404_when_task_belongs_to_another_user()
    {
        var alice = await NewUserAsync("alice");
        var bob = await NewUserAsync("bob");
        var aliceTask = await CreateTaskAsync(alice, "Alice secret");

        var resp = await bob.Http.GetAsync($"/api/tasks/{aliceTask.Id}");
        resp.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task ToggleComplete_persists_to_db()
    {
        var api = await NewUserAsync();
        var task = await CreateTaskAsync(api, "T");

        var resp = await api.Http.PatchAsJsonAsync(
            $"/api/tasks/{task.Id}/complete", new ToggleCompleteRequest(true));
        resp.EnsureSuccessStatusCode();
        var updated = (await resp.Content.ReadFromJsonAsync<TaskResponse>())!;
        updated.IsComplete.Should().BeTrue();

        var stored = await ReadDbAsync(db => db.Tasks.AsNoTracking().FirstAsync(t => t.Id == task.Id));
        stored.IsComplete.Should().BeTrue();
    }

    [Fact]
    public async Task Delete_removes_task_and_associated_tasktag_rows()
    {
        var api = await NewUserAsync();
        var task = await CreateTaskAsync(api, "Doomed", null, "desc", "x", "y");

        (await ReadDbAsync(db => db.TaskTags.AsNoTracking().CountAsync(tt => tt.TaskId == task.Id)))
            .Should().Be(2);

        var del = await api.Http.DeleteAsync($"/api/tasks/{task.Id}");
        del.StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await ReadDbAsync(db => db.Tasks.AsNoTracking().AnyAsync(t => t.Id == task.Id)))
            .Should().BeFalse();
        (await ReadDbAsync(db => db.TaskTags.AsNoTracking().AnyAsync(tt => tt.TaskId == task.Id)))
            .Should().BeFalse();
    }

    [Fact]
    public async Task Delete_returns_404_when_task_belongs_to_another_user()
    {
        var alice = await NewUserAsync("alice");
        var bob = await NewUserAsync("bob");
        var aliceTask = await CreateTaskAsync(alice, "Alice protected", null, "desc", "a");

        var resp = await bob.Http.DeleteAsync($"/api/tasks/{aliceTask.Id}");
        resp.StatusCode.Should().Be(HttpStatusCode.NotFound);

        (await ReadDbAsync(db => db.Tasks.AsNoTracking().AnyAsync(t => t.Id == aliceTask.Id)))
            .Should().BeTrue();
    }

    [Theory]
    [InlineData("/api/tasks?status=Bogus")]
    [InlineData("/api/tasks?sortBy=Bogus")]
    [InlineData("/api/tasks?sortDir=Bogus")]
    [InlineData("/api/tasks?page=abc")]
    [InlineData("/api/tasks?pageSize=xyz")]
    public async Task List_returns_400_for_invalid_query_values(string url)
    {
        var api = await NewUserAsync();
        var resp = await api.Http.GetAsync(url);
        resp.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task List_filters_by_status_across_all_four_buckets()
    {
        var api = await NewUserAsync();
        await CreateTaskAsync(api, "Past", DateTime.UtcNow.AddDays(-2));
        await CreateTaskAsync(api, "Future", DateTime.UtcNow.AddDays(2));
        var done = await CreateTaskAsync(api, "Done", DateTime.UtcNow.AddDays(-1));
        await api.Http.PatchAsJsonAsync($"/api/tasks/{done.Id}/complete", new ToggleCompleteRequest(true));

        var overdue = await api.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>("/api/tasks?status=Overdue");
        overdue!.Items.Select(i => i.Title).Should().Equal("Past");

        var upcoming = await api.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>("/api/tasks?status=Upcoming");
        upcoming!.Items.Select(i => i.Title).Should().Equal("Future");

        var complete = await api.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>("/api/tasks?status=Complete");
        complete!.Items.Select(i => i.Title).Should().Equal("Done");

        var uncomplete = await api.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>("/api/tasks?status=Uncomplete");
        uncomplete!.Items.Select(i => i.Title).Should().BeEquivalentTo(new[] { "Past", "Future" });
    }

    [Fact]
    public async Task List_filters_by_search_in_title_and_description()
    {
        var api = await NewUserAsync();
        await CreateTaskAsync(api, "Buy milk", description: "for the cat");
        await CreateTaskAsync(api, "Walk dog", description: "in the park");

        var byTitle = await api.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>("/api/tasks?search=milk");
        byTitle!.Items.Should().ContainSingle().Which.Title.Should().Be("Buy milk");

        var byDescription = await api.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>("/api/tasks?search=park");
        byDescription!.Items.Should().ContainSingle().Which.Title.Should().Be("Walk dog");
    }

    [Fact]
    public async Task List_filters_by_tags()
    {
        var api = await NewUserAsync();
        await CreateTaskAsync(api, "A", null, "desc", "work");
        await CreateTaskAsync(api, "B", null, "desc", "home");

        var work = await api.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>("/api/tasks?tags=work");
        work!.Items.Should().ContainSingle().Which.Title.Should().Be("A");
    }

    [Fact]
    public async Task List_sort_by_title_is_case_insensitive()
    {
        var api = await NewUserAsync();
        await CreateTaskAsync(api, "banana");
        await CreateTaskAsync(api, "Apple");
        await CreateTaskAsync(api, "cherry");
        await CreateTaskAsync(api, "Date");

        var asc = await api.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>("/api/tasks?sortBy=Title&sortDir=Asc");
        asc!.Items.Select(i => i.Title).Should().Equal("Apple", "banana", "cherry", "Date");

        var desc = await api.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>("/api/tasks?sortBy=Title&sortDir=Desc");
        desc!.Items.Select(i => i.Title).Should().Equal("Date", "cherry", "banana", "Apple");
    }

    [Fact]
    public async Task List_paginates()
    {
        var api = await NewUserAsync();
        for (int i = 0; i < 5; i++) await CreateTaskAsync(api, $"T{i}");

        var p1 = await api.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>(
            "/api/tasks?page=1&pageSize=2&sortBy=Title&sortDir=Asc");
        p1!.Items.Should().HaveCount(2);
        p1.TotalItems.Should().Be(5);
        p1.TotalPages.Should().Be(3);

        var p3 = await api.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>(
            "/api/tasks?page=3&pageSize=2&sortBy=Title&sortDir=Asc");
        p3!.Items.Should().HaveCount(1);
    }

    [Fact]
    public async Task List_only_returns_current_users_tasks()
    {
        var alice = await NewUserAsync("alice");
        var bob = await NewUserAsync("bob");

        await CreateTaskAsync(alice, "Alice 1");
        await CreateTaskAsync(alice, "Alice 2");
        await CreateTaskAsync(bob, "Bob 1");

        var aliceList = await alice.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>("/api/tasks");
        aliceList!.TotalItems.Should().Be(2);
        aliceList.Items.Select(t => t.Title).Should().BeEquivalentTo(new[] { "Alice 1", "Alice 2" });

        var bobList = await bob.Http.GetFromJsonAsync<PagedResponse<TaskResponse>>("/api/tasks");
        bobList!.TotalItems.Should().Be(1);
        bobList.Items.Select(t => t.Title).Should().Equal("Bob 1");
    }
}
