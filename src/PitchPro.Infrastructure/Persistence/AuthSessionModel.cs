using Microsoft.EntityFrameworkCore;
using PitchPro.Infrastructure.Identity;

namespace PitchPro.Infrastructure.Persistence;

internal static class AuthSessionModel
{
    internal static void ConfigureAuthSessions(this ModelBuilder model)
    {
        model.Entity<AuthSession>(session =>
        {
            session.Property(item => item.SecurityStamp).HasMaxLength(128);
            session.HasIndex(item => item.ExpiresAt);
            session.HasOne(item => item.User).WithMany().HasForeignKey(item => item.UserId);
            session.HasMany(item => item.Credentials).WithOne().HasForeignKey(item => item.SessionId);
        });

        model.Entity<RefreshCredential>(credential =>
        {
            credential.Property(item => item.TokenHash).HasMaxLength(64).IsFixedLength().IsUnicode(false);
            credential.HasIndex(item => item.TokenHash).IsUnique();
        });
    }
}
