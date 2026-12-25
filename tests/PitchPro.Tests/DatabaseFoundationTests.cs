using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using PitchPro.Domain.Academy;
using PitchPro.Domain.Identity;
using PitchPro.Infrastructure.Identity;
using Xunit;

namespace PitchPro.Tests;

public sealed class DatabaseFoundationTests(SqlServerFixture database) : IClassFixture<SqlServerFixture>
{
    [Fact]
    public async Task MigrationCanBeReappliedAndSeedsExactlyFiveRoles()
    {
        await using var db = database.OpenContext();

        await db.Database.MigrateAsync();

        Assert.Empty(await db.Database.GetPendingMigrationsAsync());
        Assert.Equal(
            [AcademyRoles.Administrator, AcademyRoles.Coach, AcademyRoles.Finance, AcademyRoles.Guardian, AcademyRoles.Player],
            await db.Roles.OrderBy(role => role.Name).Select(role => role.Name).ToListAsync());
        Assert.Equal("EUR", (await db.AcademySettings.SingleAsync()).Currency);
    }

    [Fact]
    public async Task IdentityDoesNotAllowDuplicateEmailOrASecondRole()
    {
        await using var db = database.OpenContext();
        var id = Guid.NewGuid();
        var user = new ApplicationUser
        {
            Id = id,
            Email = "one@pitchpro.example",
            NormalizedEmail = "ONE@PITCHPRO.EXAMPLE",
            UserName = "first",
            NormalizedUserName = "FIRST",
            DisplayName = "Fictional user"
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();

        db.Users.Add(new ApplicationUser
        {
            Email = user.Email,
            NormalizedEmail = user.NormalizedEmail,
            UserName = "second",
            NormalizedUserName = "SECOND",
            DisplayName = "Another fictional user"
        });
        await AssertUniqueConstraint(() => db.SaveChangesAsync());
        db.ChangeTracker.Clear();

        var roleIds = await db.Roles.OrderBy(role => role.Name).Select(role => role.Id).Take(2).ToListAsync();
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = id, RoleId = roleIds[0] });
        await db.SaveChangesAsync();
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = id, RoleId = roleIds[1] });
        await AssertUniqueConstraint(() => db.SaveChangesAsync());
    }

    [Fact]
    public async Task ClosedRosterMembershipsStayInHistoryAndReleaseTheirJersey()
    {
        await using var db = database.OpenContext();
        var joined = DateTimeOffset.Parse("2026-08-25T15:00:00Z");
        var first = NewPlayer(joined);
        var second = NewPlayer(joined);
        var u14 = NewTeam("Barça U14");
        var reserve = NewTeam("Barça U14 Reserve");
        db.AddRange(first, second, u14, reserve);
        await db.SaveChangesAsync();

        var open = Membership(first.Id, u14.Id, joined);
        db.TeamMemberships.Add(open);
        await db.SaveChangesAsync();

        var sameNumber = Membership(second.Id, u14.Id, joined);
        db.TeamMemberships.Add(sameNumber);
        await AssertUniqueConstraint(() => db.SaveChangesAsync());
        db.Entry(sameNumber).State = EntityState.Detached;

        var doubleAssignment = Membership(first.Id, reserve.Id, joined);
        db.TeamMemberships.Add(doubleAssignment);
        await AssertUniqueConstraint(() => db.SaveChangesAsync());
        db.Entry(doubleAssignment).State = EntityState.Detached;

        var transfer = joined.AddDays(14);
        open.LeftAt = transfer;
        await db.SaveChangesAsync();
        db.TeamMemberships.AddRange(Membership(first.Id, reserve.Id, transfer), Membership(second.Id, u14.Id, transfer));
        await db.SaveChangesAsync();

        Assert.Equal(transfer, (await db.TeamMemberships.SingleAsync(item => item.Id == open.Id)).LeftAt);
        Assert.Equal(2, await db.TeamMemberships.CountAsync(item => item.LeftAt == null));
    }

    [Fact]
    public async Task GuardianLinksRequireExistingProfiles()
    {
        await using var db = database.OpenContext();
        var player = NewPlayer(DateTimeOffset.Parse("2026-08-25T15:00:00Z"));
        db.Players.Add(player);
        await db.SaveChangesAsync();
        db.PlayerGuardians.Add(new PlayerGuardian
        {
            PlayerId = player.Id,
            GuardianId = Guid.NewGuid(),
            Relationship = "guardian"
        });

        var error = await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
        Assert.Equal(547, Assert.IsType<SqlException>(error.InnerException).Number);
    }

    private static async Task AssertUniqueConstraint(Func<Task> save)
    {
        var error = await Assert.ThrowsAsync<DbUpdateException>(save);
        Assert.Contains(Assert.IsType<SqlException>(error.InnerException).Number, new[] { 2601, 2627 });
    }

    private static Team NewTeam(string name) => new()
    {
        Id = Guid.NewGuid(),
        Name = name,
        Category = "U14",
        Season = "2026/27",
        EligibilityDate = new DateOnly(2026, 8, 1),
        MinimumAge = 12,
        MaximumAge = 13,
        Capacity = 20
    };

    private static Player NewPlayer(DateTimeOffset registered) => new()
    {
        Id = Guid.NewGuid(),
        FullName = "Fictional player",
        RegistrationNumber = Guid.NewGuid().ToString("N"),
        BirthDate = new DateOnly(2013, 6, 15),
        Nationality = "Spain",
        RegisteredAt = registered
    };

    private static TeamMembership Membership(Guid player, Guid team, DateTimeOffset joined) => new()
    {
        Id = Guid.NewGuid(),
        PlayerId = player,
        TeamId = team,
        JerseyNumber = 8,
        JoinedAt = joined
    };
}
