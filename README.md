# api.walters.nu

Run with the .NET 10 SDK using `dotnet run --urls http://localhost:5098`.
Open http://localhost:5098/ for the dashboard, /#docs for the REST guide and /openapi/v1.json for OpenAPI.

Anyone with access can read, create, replace or delete records. This tracks status only and never runs deployments.
Use a single process with a persistent writable data/ directory. The JSON file starts empty.
