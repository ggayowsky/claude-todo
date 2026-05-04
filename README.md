# Todo App

A small to-do task management app with a .NET 8 + EF Core (SQLite) backend and a React + TypeScript + TanStack Query frontend.

## Quick start (Docker — recommended)

Requires Docker Desktop / Docker Compose v2.

```bash
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API + Swagger: http://localhost:5080/swagger

To stop and wipe data:

```bash
docker compose down -v
```

## Local development (without Docker)

### Backend

```bash
cd backend
dotnet restore
dotnet run --project Todo.Api
```

The API listens on http://localhost:5080. Swagger is at `/swagger`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite dev server runs on http://localhost:5173 and points at `http://localhost:5080` by default.

## Tests

### Backend

```bash
cd backend
dotnet test
```


### Frontend

```bash
cd frontend
npm test
```


# What would I do differently if I had more time?

Better build tooling:
* Linters and formatters on the backend and frontend
* Continuous integration, running tests, linters, formatters on different stacks
* Auto generating web server typescript files based on swagger API

Better deployment management
* Automating migrations upon deployment
* Automatic management of container deployment, scaling (e.g. kubernetes)
* Secret management to avoid storing compromising information

Better observability:
* Ability to log messages from the server (e.g. datadog or grafana)
* Ability to capture and view errors thrown from either the frontend or backend (e.g. sentry or datadog)
* Add telemetry to code to trace call, get insight on DB performance, etc. (e.g. datadog or grafana)

Better infrastructure
* Add load balancers for server traffic
* Add read replicas for better read performance

Better frontend reusuability
* Internalization of the text
* Create a design system to create atomic components that would allow for consistency across the site

# Future features

* Recurring tasks - Users have the ability to set how often a task repeats
* Task lists - Ability to group tasks into different lists
  * Task list sharing - Ability to have multiple users work on the same task
  * Task assigning - Ability to assign tasks to different users
* Sub tasks - Ability for tasks to be broken down into smaller tasks