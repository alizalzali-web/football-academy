namespace PitchPro.Domain.Academy;

public sealed class AcademySettings
{
    public int Id { get; init; } = 1;
    public required string Name { get; set; }
    public required string TimeZone { get; set; }
    public required string Currency { get; set; }
}

public sealed class Team
{
    public Guid Id { get; init; }
    public required string Name { get; set; }
    public required string Category { get; set; }
    public required string Season { get; set; }
    public DateOnly EligibilityDate { get; set; }
    public int MinimumAge { get; set; }
    public int MaximumAge { get; set; }
    public int Capacity { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class Player
{
    public Guid Id { get; init; }
    public Guid? UserId { get; set; }
    public required string RegistrationNumber { get; init; }
    public required string FullName { get; set; }
    public DateOnly BirthDate { get; set; }
    public required string Nationality { get; set; }
    public string? PreferredPosition { get; set; }
    public DateTimeOffset RegisteredAt { get; init; }
    public DateTimeOffset? ArchivedAt { get; set; }
}

public sealed class Coach
{
    public Guid Id { get; init; }
    public Guid? UserId { get; set; }
    public required string FullName { get; set; }
    public string? Qualification { get; set; }
}

public sealed class Guardian
{
    public Guid Id { get; init; }
    public Guid? UserId { get; set; }
    public required string FullName { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
}

public sealed class PlayerGuardian
{
    public Guid PlayerId { get; init; }
    public Guid GuardianId { get; init; }
    public required string Relationship { get; set; }
}

public sealed class TeamCoach
{
    public Guid TeamId { get; init; }
    public Guid CoachId { get; init; }
}

public sealed class TeamMembership
{
    public Guid Id { get; init; }
    public Guid TeamId { get; init; }
    public Guid PlayerId { get; init; }
    public int JerseyNumber { get; set; }
    public DateTimeOffset JoinedAt { get; init; }
    public DateTimeOffset? LeftAt { get; set; }
}
