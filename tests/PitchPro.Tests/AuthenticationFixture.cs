using System.Security.Cryptography;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using PitchPro.Domain.Identity;
using PitchPro.Infrastructure.Identity;
using PitchPro.Infrastructure.Persistence;
using Xunit;

namespace PitchPro.Tests;

public sealed class AuthenticationFixture : IAsyncLifetime
{
    private readonly SqlServerFixture database = new();
    private WebApplicationFactory<Program>? factory;

    internal string SigningKey { get; } = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    internal string Password { get; } = $"PitchPro!{Convert.ToHexString(RandomNumberGenerator.GetBytes(16))}a";
    internal const string Issuer = "PitchPro.Tests";
    internal const string Audience = "PitchPro.Test.Api";

    public async Task InitializeAsync()
    {
        await database.InitializeAsync();
        factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["ConnectionStrings:PitchPro"] = database.ConnectionString,
                    ["Authentication:Issuer"] = Issuer,
                    ["Authentication:Audience"] = Audience,
                    ["Authentication:SigningKey"] = SigningKey
                }));
        });

        using var scope = factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        foreach (var role in new[] { AcademyRoles.Administrator, AcademyRoles.Coach, AcademyRoles.Player,
                     AcademyRoles.Guardian, AcademyRoles.Finance })
        {
            var email = Email(role);
            var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = email, Email = email, DisplayName = role };
            Assert.True((await users.CreateAsync(user, Password)).Succeeded);
            Assert.True((await users.AddToRoleAsync(user, role)).Succeeded);
        }
    }

    internal static string Email(string role) => $"{role}@pitchpro.example";

    internal HttpClient OpenClient() => factory!.CreateClient(new WebApplicationFactoryClientOptions
    {
        BaseAddress = new Uri("https://localhost"),
        HandleCookies = false,
        AllowAutoRedirect = false
    });

    internal PitchProDbContext OpenDatabase() => database.OpenContext();

    public async Task DisposeAsync()
    {
        if (factory is not null) await factory.DisposeAsync();
        await database.DisposeAsync();
    }
}
