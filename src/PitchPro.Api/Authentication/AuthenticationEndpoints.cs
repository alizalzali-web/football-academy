using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PitchPro.Domain.Identity;
using PitchPro.Infrastructure.Persistence;

namespace PitchPro.Api.Authentication;

internal sealed record LoginRequest(string? Email, string? Password);
internal sealed record CurrentSession(
    Guid Id,
    string Name,
    string Email,
    string Role,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<Guid>? PlayerIds = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] Guid? CoachId = null);

internal static class AuthenticationEndpoints
{
    internal const string RefreshCookie = "__Secure-PitchPro-Refresh";

    internal static void MapPitchProAuthentication(this IEndpointRouteBuilder endpoints)
    {
        var api = endpoints.MapGroup("/api/v1");
        var auth = api.MapGroup("/auth").AllowAnonymous().WithMetadata(new RequestSizeLimitAttribute(4096));

        auth.MapGet("/antiforgery", (HttpContext context, IAntiforgery antiforgery) =>
            Results.Ok(new { antiforgery.GetAndStoreTokens(context).RequestToken }));

        auth.MapPost("/login", LoginAsync).AddEndpointFilter(ValidateAntiforgeryAsync)
            .RequireRateLimiting(AuthenticationServices.SignInLimiter);
        auth.MapPost("/refresh", RefreshAsync).AddEndpointFilter(ValidateAntiforgeryAsync);
        auth.MapPost("/logout", LogoutAsync).AddEndpointFilter(ValidateAntiforgeryAsync);
        api.MapGet("/me", MeAsync).RequireAuthorization();
    }

    private static async ValueTask<object?> ValidateAntiforgeryAsync(
        EndpointFilterInvocationContext invocation, EndpointFilterDelegate next)
    {
        var context = invocation.HttpContext;
        context.Response.Headers.CacheControl = "no-store";
        var antiforgery = context.RequestServices.GetRequiredService<IAntiforgery>();
        try
        {
            await antiforgery.ValidateRequestAsync(context);
        }
        catch (AntiforgeryValidationException)
        {
            return Results.Problem(statusCode: StatusCodes.Status400BadRequest,
                detail: "Refresh the security token and try again.");
        }

        return await next(invocation);
    }

    private static async Task<IResult> LoginAsync(
        LoginRequest input, HttpContext context, AccountSessions sessions, CancellationToken cancellationToken)
    {
        if (input.Email is not { Length: > 0 and <= 256 } email || string.IsNullOrWhiteSpace(email)
            || input.Password is not { Length: > 0 and <= 256 } password)
        {
            return Results.Problem(statusCode: StatusCodes.Status400BadRequest, detail: "Enter an email and password.");
        }

        var grant = await sessions.LoginAsync(email, password, ReadCookie(context), cancellationToken);
        return grant is null
            ? Results.Problem(statusCode: StatusCodes.Status401Unauthorized, detail: "The email or password is incorrect.")
            : SendGrant(context, grant);
    }

    private static async Task<IResult> RefreshAsync(
        HttpContext context, AccountSessions sessions, CancellationToken cancellationToken)
    {
        var grant = await sessions.RefreshAsync(ReadCookie(context), cancellationToken);
        if (grant is not null) return SendGrant(context, grant);

        context.Response.Cookies.Delete(RefreshCookie, RefreshCookieOptions());
        return Results.Unauthorized();
    }

    private static async Task<IResult> LogoutAsync(
        HttpContext context, AccountSessions sessions, CancellationToken cancellationToken)
    {
        await sessions.LogoutAsync(ReadCookie(context), cancellationToken);
        context.Response.Cookies.Delete(RefreshCookie, RefreshCookieOptions());
        return Results.NoContent();
    }

    private static async Task<IResult> MeAsync(
        ClaimsPrincipal principal, HttpContext context, PitchProDbContext db, CancellationToken cancellationToken)
    {
        context.Response.Headers.CacheControl = "no-store";
        if (!Guid.TryParse(principal.FindFirstValue(JwtRegisteredClaimNames.Sub), out var userId)
            || AuthenticationServices.GetRole(principal) is not { } role)
        {
            return Results.Unauthorized();
        }

        var user = await db.Users.AsNoTracking().Where(item => item.Id == userId && item.IsActive)
            .Select(item => new { item.Id, item.DisplayName, item.Email })
            .SingleOrDefaultAsync(cancellationToken);
        if (user?.Email is not { } email) return Results.Unauthorized();

        IReadOnlyList<Guid>? playerIds = role switch
        {
            AcademyRoles.Player => await db.Players.Where(player => player.UserId == userId && player.ArchivedAt == null)
                .Select(player => player.Id).ToListAsync(cancellationToken),
            AcademyRoles.Guardian => await (
                from guardian in db.Guardians
                join link in db.PlayerGuardians on guardian.Id equals link.GuardianId
                join player in db.Players on link.PlayerId equals player.Id
                where guardian.UserId == userId && player.ArchivedAt == null
                select player.Id).Order().ToListAsync(cancellationToken),
            _ => null
        };
        var coachId = role == AcademyRoles.Coach
            ? await db.Coaches.Where(coach => coach.UserId == userId)
                .Select(coach => (Guid?)coach.Id).SingleOrDefaultAsync(cancellationToken)
            : null;

        return Results.Ok(new CurrentSession(user.Id, user.DisplayName, email, role, playerIds, coachId));
    }

    private static string? ReadCookie(HttpContext context) => context.Request.Cookies[RefreshCookie];

    private static IResult SendGrant(HttpContext context, SessionGrant grant)
    {
        var cookie = RefreshCookieOptions();
        cookie.Expires = grant.ExpiresAt;
        context.Response.Cookies.Append(RefreshCookie, grant.RefreshToken, cookie);
        return Results.Ok(new { grant.AccessToken });
    }

    private static CookieOptions RefreshCookieOptions() => new()
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Path = "/api/v1/auth",
        IsEssential = true
    };
}
