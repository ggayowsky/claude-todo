using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Todo.Api.Dtos;
using Todo.Api.Services;

namespace Todo.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/tasks")]
public class TasksController : ControllerBase
{
    private readonly ITaskService _svc;
    private readonly IValidator<CreateTaskRequest> _createValidator;
    private readonly IValidator<UpdateTaskRequest> _updateValidator;

    public TasksController(
        ITaskService svc,
        IValidator<CreateTaskRequest> createValidator,
        IValidator<UpdateTaskRequest> updateValidator)
    {
        _svc = svc;
        _createValidator = createValidator;
        _updateValidator = updateValidator;
    }

    [HttpGet]
    public async Task<PagedResponse<TaskResponse>> List([FromQuery] TaskQuery q, CancellationToken ct)
    {
        var result = await _svc.ListAsync(q.ToParams(), ct);
        return PagedResponse<TaskResponse>.FromResult(result, TaskResponse.FromEntity);
    }

    [HttpGet("{id:int}")]
    public async Task<TaskResponse> Get(int id, CancellationToken ct) =>
        TaskResponse.FromEntity(await _svc.GetAsync(id, ct));

    [HttpPost]
    public async Task<ActionResult<TaskResponse>> Create(CreateTaskRequest req, CancellationToken ct)
    {
        await _createValidator.ValidateAndThrowAsync(req, ct);
        var task = await _svc.CreateAsync(req.Title, req.Description, req.DueDate, req.Tags ?? new(), ct);
        var dto = TaskResponse.FromEntity(task);
        return CreatedAtAction(nameof(Get), new { id = dto.Id }, dto);
    }

    [HttpPut("{id:int}")]
    public async Task<TaskResponse> Update(int id, UpdateTaskRequest req, CancellationToken ct)
    {
        await _updateValidator.ValidateAndThrowAsync(req, ct);
        var task = await _svc.UpdateAsync(id, req.Title, req.Description, req.DueDate, req.Tags ?? new(), ct);
        return TaskResponse.FromEntity(task);
    }

    [HttpPatch("{id:int}/complete")]
    public async Task<TaskResponse> ToggleComplete(int id, ToggleCompleteRequest req, CancellationToken ct) =>
        TaskResponse.FromEntity(await _svc.SetCompleteAsync(id, req.IsComplete, ct));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await _svc.DeleteAsync(id, ct);
        return NoContent();
    }
}
