namespace Todo.Api.Exceptions;

public class NotFoundException : Exception { public NotFoundException(string m) : base(m) { } }
public class ConflictException : Exception { public ConflictException(string m) : base(m) { } }
public class UnauthorizedException : Exception { public UnauthorizedException(string m) : base(m) { } }
public class ValidationFailedException : Exception
{
    public IDictionary<string, string[]> Errors { get; }
    public ValidationFailedException(IDictionary<string, string[]> errors) : base("Validation failed")
    {
        Errors = errors;
    }
}
