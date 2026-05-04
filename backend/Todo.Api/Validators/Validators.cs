using FluentValidation;
using Todo.Api.Dtos;

namespace Todo.Api.Validators;

public class RegisterRequestValidator : AbstractValidator<RegisterRequest>
{
    public RegisterRequestValidator()
    {
        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email is required.")
            .EmailAddress().WithMessage("Enter a valid email address.")
            .MaximumLength(256).WithMessage("Email must be 256 characters or fewer.");
        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("Password is required.")
            .MinimumLength(8).WithMessage("Password must be at least 8 characters.")
            .MaximumLength(128).WithMessage("Password must be 128 characters or fewer.");
    }
}

public class LoginRequestValidator : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email is required.")
            .EmailAddress().WithMessage("Enter a valid email address.");
        RuleFor(x => x.Password).NotEmpty().WithMessage("Password is required.");
    }
}

public class CreateTaskRequestValidator : AbstractValidator<CreateTaskRequest>
{
    public CreateTaskRequestValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("Title is required.")
            .MaximumLength(200).WithMessage("Title must be 200 characters or fewer.");
        RuleFor(x => x.Description)
            .MaximumLength(2000).WithMessage("Description must be 2000 characters or fewer.");
        RuleForEach(x => x.Tags)
            .NotEmpty().WithMessage("Tags cannot be blank.")
            .MaximumLength(50).WithMessage("Each tag must be 50 characters or fewer.")
            .When(x => x.Tags != null);
        RuleFor(x => x.Tags)
            .Must(t => t == null || t.Count <= 20)
            .WithMessage("A task can have at most 20 tags.");
    }
}

public class UpdateTaskRequestValidator : AbstractValidator<UpdateTaskRequest>
{
    public UpdateTaskRequestValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("Title is required.")
            .MaximumLength(200).WithMessage("Title must be 200 characters or fewer.");
        RuleFor(x => x.Description)
            .MaximumLength(2000).WithMessage("Description must be 2000 characters or fewer.");
        RuleForEach(x => x.Tags)
            .NotEmpty().WithMessage("Tags cannot be blank.")
            .MaximumLength(50).WithMessage("Each tag must be 50 characters or fewer.")
            .When(x => x.Tags != null);
        RuleFor(x => x.Tags)
            .Must(t => t == null || t.Count <= 20)
            .WithMessage("A task can have at most 20 tags.");
    }
}
