namespace PitchPro.Infrastructure.Identity;

public sealed class AuthSession
{
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public ApplicationUser User { get; set; } = null!;
    public required string SecurityStamp { get; init; }
    public DateTimeOffset CreatedAt { get; init; }
    public DateTimeOffset ExpiresAt { get; init; }
    public DateTimeOffset LastRefreshedAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
    public ICollection<RefreshCredential> Credentials { get; } = [];
}

public sealed class RefreshCredential
{
    public Guid Id { get; init; }
    public Guid SessionId { get; init; }
    public required string TokenHash { get; init; }
    public DateTimeOffset IssuedAt { get; init; }
    public DateTimeOffset? ConsumedAt { get; set; }
}
