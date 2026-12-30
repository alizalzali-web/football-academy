using System.Globalization;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace PitchPro.Api.Authentication;

internal sealed class TokenSettings
{
    public string Issuer { get; init; } = "PitchPro";
    public string Audience { get; init; } = "PitchPro.Api";
    public string SigningKey { get; init; } = "";

    public bool HasValidSigningKey()
    {
        Span<byte> key = stackalloc byte[32];
        return Convert.TryFromBase64String(SigningKey, key, out var size) && size == key.Length;
    }
}

internal sealed class AccessTokens(IOptions<TokenSettings> options, TimeProvider clock)
{
    internal const string RoleClaim = "role";
    private readonly TokenSettings settings = options.Value;
    private readonly SymmetricSecurityKey key = new(Convert.FromBase64String(options.Value.SigningKey));

    public TokenValidationParameters ValidationParameters => new()
    {
        ValidateIssuer = true,
        ValidIssuer = settings.Issuer,
        ValidateAudience = true,
        ValidAudience = settings.Audience,
        IgnoreTrailingSlashWhenValidatingAudience = false,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = key,
        ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
        RequireSignedTokens = true,
        RequireExpirationTime = true,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero,
        NameClaimType = JwtRegisteredClaimNames.Sub,
        RoleClaimType = RoleClaim
    };

    public string Issue(Guid userId, Guid sessionId, string role)
    {
        var now = clock.GetUtcNow();
        var token = new JwtSecurityToken(
            settings.Issuer,
            settings.Audience,
            [
                new(JwtRegisteredClaimNames.Sub, userId.ToString()),
                new(JwtRegisteredClaimNames.Sid, sessionId.ToString()),
                new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
                new(JwtRegisteredClaimNames.Iat, now.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture),
                    ClaimValueTypes.Integer64),
                new(RoleClaim, role)
            ],
            now.UtcDateTime,
            now.AddMinutes(5).UtcDateTime,
            new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
