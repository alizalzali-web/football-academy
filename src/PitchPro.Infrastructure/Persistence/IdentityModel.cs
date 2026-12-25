using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using PitchPro.Domain.Identity;
using PitchPro.Infrastructure.Identity;

namespace PitchPro.Infrastructure.Persistence;

internal static class IdentityModel
{
    internal static void ConfigureIdentity(this ModelBuilder model)
    {
        model.Entity<ApplicationUser>(user =>
        {
            user.Property(item => item.DisplayName).HasMaxLength(120).IsRequired();
            user.Property(item => item.Email).IsRequired();
            user.Property(item => item.NormalizedEmail).IsRequired();
            user.HasIndex(item => item.NormalizedEmail).IsUnique();
        });

        model.Entity<IdentityUserRole<Guid>>()
            .HasIndex(item => item.UserId).IsUnique();

        model.Entity<IdentityRole<Guid>>().HasData(
            Role("3e1bdfcb-0215-4bb3-9710-faae68a57941", AcademyRoles.Administrator),
            Role("bf3721f8-6f0e-4521-9826-a9c39efdeedb", AcademyRoles.Coach),
            Role("499eed42-01ca-461b-81f6-0d49d8d4a0e8", AcademyRoles.Player),
            Role("ba05533c-f6a5-4137-bd3d-736fd33108d8", AcademyRoles.Guardian),
            Role("c2adb451-a044-4003-9bbe-f9529c726c1c", AcademyRoles.Finance));
    }

    private static IdentityRole<Guid> Role(string id, string name) => new()
    {
        Id = Guid.Parse(id),
        Name = name,
        NormalizedName = name.ToUpperInvariant(),
        ConcurrencyStamp = id
    };
}
