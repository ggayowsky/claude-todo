using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Todo.Api.Dtos;
using Todo.Api.Services;

namespace Todo.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/tags")]
public class TagsController : ControllerBase
{
    private readonly ITagService _svc;
    public TagsController(ITagService svc) { _svc = svc; }

    [HttpGet]
    public async Task<PagedResponse<TagResponse>> List([FromQuery] TagQuery q, CancellationToken ct)
    {
        var result = await _svc.ListAsync(q.ToParams(), ct);
        return PagedResponse<TagResponse>.FromResult(result, TagResponse.FromEntity);
    }
}
