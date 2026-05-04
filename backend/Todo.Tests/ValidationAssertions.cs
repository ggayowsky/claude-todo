using System.Text.Json;

namespace Todo.Tests;

public static class ValidationAssertions
{
    public static async Task<Dictionary<string, string[]>> ReadErrorsAsync(this HttpResponseMessage resp)
    {
        var stream = await resp.Content.ReadAsStreamAsync();
        using var doc = await JsonDocument.ParseAsync(stream);
        var dict = new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase);
        if (!doc.RootElement.TryGetProperty("errors", out var errors) || errors.ValueKind != JsonValueKind.Object)
            return dict;
        foreach (var prop in errors.EnumerateObject())
            dict[prop.Name] = prop.Value.EnumerateArray().Select(v => v.GetString()!).ToArray();
        return dict;
    }
}
