using Microsoft.AspNetCore.Identity;
using PitchPro.Domain.Identity;
using PitchPro.Infrastructure.Identity;
using PitchPro.Infrastructure.Persistence;

namespace PitchPro.Api.Authentication;

internal static class DemoAccounts
{
    private static readonly (string Email, string Name, string Role)[] Accounts =
    [
        ("alex@pitchpro.example", "Àlex Soler", AcademyRoles.Administrator),
        ("daniel@pitchpro.example", "Dani Ferrer", AcademyRoles.Coach),
        ("ivet@pitchpro.example", "Ivet Solé", AcademyRoles.Player),
        ("marina@pitchpro.example", "Marina Solé", AcademyRoles.Guardian),
        ("julia@pitchpro.example", "Júlia Vidal", AcademyRoles.Finance)
    ];

    internal static async Task SeedAsync(WebApplication app)
    {
        if (!app.Environment.IsDevelopment())
        {
            throw new InvalidOperationException("The fictional account command runs only in Development.");
        }

        var password = app.Configuration["Demo:Password"];
        if (string.IsNullOrWhiteSpace(password))
        {
            throw new InvalidOperationException("Set Demo:Password in development configuration before seeding.");
        }

        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PitchProDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        await using var transaction = await db.Database.BeginTransactionAsync();
        foreach (var (email, name, role) in Accounts)
        {
            var user = await users.FindByEmailAsync(email);
            if (user is null)
            {
                user = new ApplicationUser { Id = Guid.NewGuid(), UserName = email, Email = email, DisplayName = name };
                RequireSuccess(await users.CreateAsync(user, password));
                RequireSuccess(await users.AddToRoleAsync(user, role));
            }
            else if (!(await users.GetRolesAsync(user)).SequenceEqual([role]))
            {
                throw new InvalidOperationException($"The existing demo account {email} has unexpected role assignments.");
            }
        }

        await transaction.CommitAsync();
        app.Logger.LogInformation("The five fictional demo accounts are available.");
    }

    private static void RequireSuccess(IdentityResult result)
    {
        if (!result.Succeeded)
        {
            throw new InvalidOperationException(string.Join(" ", result.Errors.Select(error => error.Description)));
        }
    }
}
