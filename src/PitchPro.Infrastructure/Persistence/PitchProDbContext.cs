using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using PitchPro.Domain.Academy;
using PitchPro.Infrastructure.Identity;

namespace PitchPro.Infrastructure.Persistence;

public sealed class PitchProDbContext(DbContextOptions<PitchProDbContext> options)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<AcademySettings> AcademySettings => Set<AcademySettings>();
    public DbSet<Team> Teams => Set<Team>();
    public DbSet<Player> Players => Set<Player>();
    public DbSet<Coach> Coaches => Set<Coach>();
    public DbSet<Guardian> Guardians => Set<Guardian>();
    public DbSet<PlayerGuardian> PlayerGuardians => Set<PlayerGuardian>();
    public DbSet<TeamCoach> TeamCoaches => Set<TeamCoach>();
    public DbSet<TeamMembership> TeamMemberships => Set<TeamMembership>();
    public DbSet<AuthSession> AuthSessions => Set<AuthSession>();
    public DbSet<RefreshCredential> RefreshCredentials => Set<RefreshCredential>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        base.OnModelCreating(model);
        model.ConfigureIdentity();
        model.ConfigureAcademy();
        model.ConfigureAuthSessions();
    }
}
