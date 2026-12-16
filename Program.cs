using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddOpenApi();
var app = builder.Build();
app.MapOpenApi();
app.UseDefaultFiles();
app.UseStaticFiles();
var store = new DeployStore(Path.Combine(app.Environment.ContentRootPath, "data"));
var deploy = app.MapGroup("/deploy").AllowAnonymous();
deploy.MapGet("/", () => store.List());
deploy.MapGet("/{id:guid}", (Guid id) => store.List().FirstOrDefault(d => d.Id == id)
    is Deploy item ? Results.Ok(item) : Results.NotFound());
deploy.MapPost("/", (Input body) => store.Save(null, body));
deploy.MapPut("/{id:guid}", (Guid id, Input body) => store.Save(id, body));
deploy.MapDelete("/{id:guid}", (Guid id) => store.Delete(id));
app.Run();

record Input(string? Name, string? Status);
record Deploy(Guid Id, string Name, string Status);

sealed class DeployStore
{
    readonly string file;
    readonly object gate = new();
    Deploy[] rows;

    public DeployStore(string directory)
    {
        Directory.CreateDirectory(directory);
        file = Path.Combine(directory, "deploy.json");
        rows = File.Exists(file) ? JsonSerializer.Deserialize<Deploy[]>(File.ReadAllBytes(file))! : [];
    }

    public Deploy[] List() { lock (gate) return rows; }

    public IResult Save(Guid? id, Input input)
    {
        var name = input.Name?.Trim();
        if (string.IsNullOrEmpty(name) || name.Length > 100 ||
            input.Status is not ("deployed" or "undeployed"))
            return Results.BadRequest("Supply a name of 1–100 characters and status deployed or undeployed.");

        lock (gate)
        {
            var item = new Deploy(id ?? Guid.NewGuid(), name, input.Status);
            if (id is null)
            {
                Commit([.. rows, item]);
                return Results.Created($"/deploy/{item.Id}", item);
            }
            if (!rows.Any(r => r.Id == id)) return Results.NotFound();
            Commit(rows.Select(r => r.Id == id ? item : r).ToArray());
            return Results.Ok(item);
        }
    }

    public IResult Delete(Guid id)
    {
        lock (gate)
        {
            var next = rows.Where(r => r.Id != id).ToArray();
            if (next.Length == rows.Length) return Results.NotFound();
            Commit(next);
            return Results.NoContent();
        }
    }

    void Commit(Deploy[] next)
    {
        File.WriteAllBytes(file + ".tmp", JsonSerializer.SerializeToUtf8Bytes(next));
        File.Move(file + ".tmp", file, true);
        rows = next;
    }
}
