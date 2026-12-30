using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using PitchPro.Infrastructure.Identity;
using PitchPro.Infrastructure.Persistence;

namespace PitchPro.Api.Authentication;

internal sealed record SessionGrant(string AccessToken, string RefreshToken, DateTimeOffset ExpiresAt);

internal sealed class AccountSessions(
    PitchProDbContext db,
    UserManager<ApplicationUser> users,
    SignInManager<ApplicationUser> signIn,
    AccessTokens accessTokens,
    TimeProvider clock)
{
    private static readonly ApplicationUser UnknownUser = new();
    private static readonly PasswordHasher<ApplicationUser> DummyHasher = new();
    private static readonly string DummyPasswordHash =
        DummyHasher.HashPassword(UnknownUser, WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(32)));

    public async Task<SessionGrant?> LoginAsync(
        string email, string password, string? priorRefreshToken, CancellationToken cancellationToken)
    {
        var user = await users.FindByEmailAsync(email.Trim());
        if (user is not { IsActive: true, TwoFactorEnabled: false, SecurityStamp: not null })
        {
            CheckDummyPassword(password);
            return null;
        }

        var result = await signIn.CheckPasswordSignInAsync(user, password, lockoutOnFailure: true);
        if (!result.Succeeded)
        {
            if (result.IsLockedOut || result.IsNotAllowed) CheckDummyPassword(password);
            return null;
        }

        var role = await RolesForUser(user.Id).SingleOrDefaultAsync(cancellationToken);
        if (role is null) return null;

        var now = clock.GetUtcNow();
        var session = new AuthSession
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            SecurityStamp = user.SecurityStamp,
            CreatedAt = now,
            ExpiresAt = now.AddDays(7),
            LastRefreshedAt = now
        };
        var refreshToken = AddCredential(session, now);

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await LogoutAsync(priorRefreshToken, cancellationToken);
        db.AuthSessions.Add(session);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return ToGrant(session, role, refreshToken);
    }

    public async Task<SessionGrant?> RefreshAsync(string? refreshToken, CancellationToken cancellationToken)
    {
        if (Digest(refreshToken) is not { } hash) return null;

        var sessionId = await db.RefreshCredentials
            .Where(credential => credential.TokenHash == hash)
            .Select(credential => (Guid?)credential.SessionId)
            .SingleOrDefaultAsync(cancellationToken);
        if (sessionId is null) return null;

        var now = clock.GetUtcNow();
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

        // Lock the session row before reading credential state. Logout and replay revocation use the same row.
        var locked = await ActiveSessions(now).Where(session => session.Id == sessionId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(session => session.LastRefreshedAt, now), cancellationToken);
        if (locked == 0) return null;

        var session = await db.AuthSessions.SingleAsync(item => item.Id == sessionId, cancellationToken);
        var credential = await db.RefreshCredentials.SingleAsync(item => item.TokenHash == hash, cancellationToken);
        var role = await RolesForUser(session.UserId).SingleOrDefaultAsync(cancellationToken);

        if (credential.ConsumedAt is not null || role is null)
        {
            session.RevokedAt = now;
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return null;
        }

        credential.ConsumedAt = now;
        var replacement = AddCredential(session, now);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return ToGrant(session, role, replacement);
    }

    public async Task LogoutAsync(string? refreshToken, CancellationToken cancellationToken)
    {
        if (Digest(refreshToken) is not { } hash) return;

        var now = clock.GetUtcNow();
        await db.AuthSessions
            .Where(session => session.RevokedAt == null
                && session.Credentials.Any(credential => credential.TokenHash == hash))
            .ExecuteUpdateAsync(setters => setters.SetProperty(session => session.RevokedAt, now), cancellationToken);
    }

    public Task<bool> IsValidAsync(Guid userId, Guid sessionId, string role, CancellationToken cancellationToken)
    {
        var roles = RolesForUser(userId);
        return ActiveSessions(clock.GetUtcNow())
            .AnyAsync(session => session.Id == sessionId && session.UserId == userId && roles.Contains(role),
                cancellationToken);
    }

    private IQueryable<AuthSession> ActiveSessions(DateTimeOffset now) =>
        db.AuthSessions.Where(session => session.RevokedAt == null && session.ExpiresAt > now
            && session.User.IsActive && !session.User.TwoFactorEnabled
            && session.User.SecurityStamp == session.SecurityStamp);

    private IQueryable<string> RolesForUser(Guid userId) =>
        from assignment in db.UserRoles
        join role in db.Roles on assignment.RoleId equals role.Id
        where assignment.UserId == userId && role.Name != null
        select role.Name!;

    private SessionGrant ToGrant(AuthSession session, string role, string refreshToken) =>
        new(accessTokens.Issue(session.UserId, session.Id, role), refreshToken, session.ExpiresAt);

    private string AddCredential(AuthSession session, DateTimeOffset now)
    {
        var token = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(32));
        db.RefreshCredentials.Add(new RefreshCredential
        {
            Id = Guid.NewGuid(),
            SessionId = session.Id,
            IssuedAt = now,
            TokenHash = Digest(token)!
        });
        return token;
    }

    private static string? Digest(string? token) =>
        token is { Length: 43 } ? Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token))) : null;

    private static void CheckDummyPassword(string password) =>
        _ = DummyHasher.VerifyHashedPassword(UnknownUser, DummyPasswordHash, password);
}
