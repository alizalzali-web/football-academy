using Microsoft.EntityFrameworkCore;
using PitchPro.Api;
using PitchPro.Infrastructure.Persistence;

var builder = WebApplication.CreateBuilder(args);
var connection = builder.Configuration.GetConnectionString("PitchPro");
if (string.IsNullOrWhiteSpace(connection))
{
    throw new InvalidOperationException("Set ConnectionStrings:PitchPro before starting the API. See docs/INSTALLATION.md.");
}

builder.Services.AddDbContext<PitchProDbContext>(options => options.UseSqlServer(connection));
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks().AddCheck<DatabaseReadiness>("sql-server", tags: ["ready"]);

var app = builder.Build();
app.UseExceptionHandler();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapHealthChecks("/health/live", new() { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new() { Predicate = check => check.Tags.Contains("ready") });

app.Run();
