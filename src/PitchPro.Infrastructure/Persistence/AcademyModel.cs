using Microsoft.EntityFrameworkCore;
using PitchPro.Domain.Academy;
using PitchPro.Infrastructure.Identity;

namespace PitchPro.Infrastructure.Persistence;

internal static class AcademyModel
{
    internal static void ConfigureAcademy(this ModelBuilder model)
    {
        model.Entity<AcademySettings>(settings =>
        {
            settings.Property(item => item.Id).ValueGeneratedNever();
            settings.Property(item => item.Name).HasMaxLength(120);
            settings.Property(item => item.TimeZone).HasMaxLength(64);
            settings.Property(item => item.Currency).HasMaxLength(3).IsFixedLength();
            settings.ToTable(table => table.HasCheckConstraint("CK_AcademySettings_Singleton", "[Id] = 1"));
            settings.HasData(new AcademySettings
            {
                Name = "PitchPro Academy",
                TimeZone = "Europe/Madrid",
                Currency = "EUR"
            });
        });

        model.Entity<Team>(team =>
        {
            team.Property(item => item.Name).HasMaxLength(100);
            team.Property(item => item.Category).HasMaxLength(24);
            team.Property(item => item.Season).HasMaxLength(9);
            team.HasIndex(item => new { item.Season, item.Name }).IsUnique();
            team.ToTable(table =>
            {
                table.HasCheckConstraint("CK_Teams_AgeRange", "[MinimumAge] >= 0 AND [MaximumAge] >= [MinimumAge]");
                table.HasCheckConstraint("CK_Teams_Capacity", "[Capacity] > 0");
            });
        });

        model.Entity<Player>(player =>
        {
            player.Property(item => item.FullName).HasMaxLength(120);
            player.Property(item => item.RegistrationNumber).HasMaxLength(32);
            player.Property(item => item.Nationality).HasMaxLength(64);
            player.Property(item => item.PreferredPosition).HasMaxLength(64);
            player.HasIndex(item => item.RegistrationNumber).IsUnique();
            player.HasOne<ApplicationUser>().WithOne().HasForeignKey<Player>(item => item.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<Coach>(coach =>
        {
            coach.Property(item => item.FullName).HasMaxLength(120);
            coach.Property(item => item.Qualification).HasMaxLength(120);
            coach.HasOne<ApplicationUser>().WithOne().HasForeignKey<Coach>(item => item.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<Guardian>(guardian =>
        {
            guardian.Property(item => item.FullName).HasMaxLength(120);
            guardian.Property(item => item.Email).HasMaxLength(256);
            guardian.Property(item => item.Phone).HasMaxLength(32);
            guardian.HasOne<ApplicationUser>().WithOne().HasForeignKey<Guardian>(item => item.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<PlayerGuardian>(link =>
        {
            link.HasKey(item => new { item.PlayerId, item.GuardianId });
            link.Property(item => item.Relationship).HasMaxLength(40);
            link.HasOne<Player>().WithMany().HasForeignKey(item => item.PlayerId)
                .OnDelete(DeleteBehavior.Restrict);
            link.HasOne<Guardian>().WithMany().HasForeignKey(item => item.GuardianId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<TeamCoach>(assignment =>
        {
            assignment.HasKey(item => new { item.TeamId, item.CoachId });
            assignment.HasOne<Team>().WithMany().HasForeignKey(item => item.TeamId)
                .OnDelete(DeleteBehavior.Restrict);
            assignment.HasOne<Coach>().WithMany().HasForeignKey(item => item.CoachId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<TeamMembership>(membership =>
        {
            membership.HasOne<Team>().WithMany().HasForeignKey(item => item.TeamId)
                .OnDelete(DeleteBehavior.Restrict);
            membership.HasOne<Player>().WithMany().HasForeignKey(item => item.PlayerId)
                .OnDelete(DeleteBehavior.Restrict);
            membership.HasIndex(item => item.PlayerId).IsUnique().HasFilter("[LeftAt] IS NULL");
            membership.HasIndex(item => new { item.TeamId, item.JerseyNumber }).IsUnique()
                .HasFilter("[LeftAt] IS NULL");
            membership.HasIndex(item => new { item.PlayerId, item.JoinedAt });
            membership.ToTable(table =>
            {
                table.HasCheckConstraint("CK_TeamMemberships_Dates", "[LeftAt] IS NULL OR [LeftAt] >= [JoinedAt]");
                table.HasCheckConstraint("CK_TeamMemberships_JerseyNumber", "[JerseyNumber] BETWEEN 1 AND 99");
            });
        });
    }
}
