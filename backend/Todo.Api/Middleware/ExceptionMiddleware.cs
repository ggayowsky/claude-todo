using System.Text.Json;
using FluentValidation;
using Todo.Api.Exceptions;

namespace Todo.Api.Middleware;

public class ExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionMiddleware> _logger;

    public ExceptionMiddleware(RequestDelegate next, ILogger<ExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task Invoke(HttpContext ctx)
    {
        try
        {
            await _next(ctx);
        }
        catch (ValidationException ex)
        {
            var errors = ex.Errors
                .GroupBy(e => e.PropertyName)
                .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).ToArray());
            await Write(ctx, 400, "Validation failed", errors);
        }
        catch (ValidationFailedException ex)
        {
            await Write(ctx, 400, ex.Message, ex.Errors);
        }
        catch (NotFoundException ex)
        {
            await Write(ctx, 404, ex.Message);
        }
        catch (ConflictException ex)
        {
            await Write(ctx, 409, ex.Message);
        }
        catch (UnauthorizedException ex)
        {
            await Write(ctx, 401, ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled exception");
            await Write(ctx, 500, "An unexpected error occurred.");
        }
    }

    private static async Task Write(HttpContext ctx, int status, string message, object? errors = null)
    {
        ctx.Response.StatusCode = status;
        ctx.Response.ContentType = "application/json";
        var payload = new
        {
            message,
            errors
        };
        await ctx.Response.WriteAsync(JsonSerializer.Serialize(payload, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        }));
    }
}
