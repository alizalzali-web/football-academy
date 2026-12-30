using Microsoft.EntityFrameworkCore;
using PitchPro.Api;
using PitchPro.Api.Authentication;
using PitchPro.Infrastructure.Persistence;

var seedDemo = args.Contains("--seed-demo", StringComparer.Ordinal);
var builder = WebApplication.CreateBuilder(args.Where(arg => arg != "--seed-demo").ToArray());

builder.Services.AddDbContext<PitchProDbContext>((services, options) =>
    options.UseSqlServer(GetConnection(services.GetRequiredService<IConfiguration>())));
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks().AddCheck<DatabaseReadiness>("sql-server", tags: ["ready"]);
builder.Services.AddPitchProAuthentication(builder.Configuration);

var app = builder.Build();
_ = GetConnection(app.Configuration);

if (seedDemo)
{
    await DemoAccounts.SeedAsync(app);
    return;
}

app.UseExceptionHandler();
app.UseHttpsRedirection();
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi().AllowAnonymous();
}

app.MapHealthChecks("/health/live", new() { Predicate = _ => false }).AllowAnonymous();
app.MapHealthChecks("/health/ready", new() { Predicate = check => check.Tags.Contains("ready") }).AllowAnonymous();
app.MapPitchProAuthentication();

app.Run();

static string GetConnection(IConfiguration configuration) =>
    configuration.GetConnectionString("PitchPro") is { } connection && !string.IsNullOrWhiteSpace(connection)
        ? connection
        : throw new InvalidOperationException("Set ConnectionStrings:PitchPro before starting the API. See docs/INSTALLATION.md.");

public partial class Program { }
