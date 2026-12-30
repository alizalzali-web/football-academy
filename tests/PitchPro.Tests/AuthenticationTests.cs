using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using PitchPro.Domain.Identity;
using Xunit;

namespace PitchPro.Tests;

public sealed class AuthenticationTests(AuthenticationFixture fixture) : IClassFixture<AuthenticationFixture>
{
    [Theory]
    [InlineData(AcademyRoles.Administrator)]
    [InlineData(AcademyRoles.Coach)]
    [InlineData(AcademyRoles.Player)]
    [InlineData(AcademyRoles.Guardian)]
    [InlineData(AcademyRoles.Finance)]
    public async Task CorrectPasswordIssuesAShortLivedTokenAndCurrentRole(string role)
    {
        using var client = fixture.OpenClient();
        var browser = new SessionClient(client);
        using var login = await browser.PostAsync("login", new { email = AuthenticationFixture.Email(role), fixture.Password });
        var token = await ReadAccessToken(login);

        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(token);
        Assert.Equal(TimeSpan.FromMinutes(5), jwt.ValidTo - jwt.ValidFrom);
        var refresh = login.Headers.GetValues("Set-Cookie").Single();
        Assert.Contains("httponly", refresh, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", refresh, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", refresh, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/api/v1/auth", refresh, StringComparison.OrdinalIgnoreCase);

        using var me = await browser.MeAsync(token);
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        var body = await me.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(role, body.GetProperty("role").GetString());
        Assert.Equal(AuthenticationFixture.Email(role), body.GetProperty("email").GetString());
        Assert.Equal("no-store", me.Headers.CacheControl?.ToString());
    }

    [Fact]
    public async Task AnonymousBadCredentialsAndRequestsWithoutAntiforgeryAreRejected()
    {
        using var client = fixture.OpenClient();
        var browser = new SessionClient(client);
        using var anonymous = await browser.MeAsync();
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);

        var request = new { email = AuthenticationFixture.Email(AcademyRoles.Coach), password = "wrong password" };
        foreach (var action in new[] { "login", "refresh", "logout" })
        {
            using var missingCsrf = await client.PostAsJsonAsync($"/api/v1/auth/{action}", request);
            Assert.Equal(HttpStatusCode.BadRequest, missingCsrf.StatusCode);
        }

        using var invalid = await browser.PostAsync("login", request);
        Assert.Equal(HttpStatusCode.Unauthorized, invalid.StatusCode);
        Assert.False(invalid.Headers.Contains("Set-Cookie"));
        using var unknown = await browser.PostAsync("login", new { email = "unknown@pitchpro.example", request.password });
        Assert.Equal(HttpStatusCode.Unauthorized, unknown.StatusCode);
        var invalidBody = await invalid.Content.ReadFromJsonAsync<JsonElement>();
        var unknownBody = await unknown.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(invalidBody.GetProperty("detail").GetString(), unknownBody.GetProperty("detail").GetString());
    }

    [Fact]
    public async Task RefreshRotatesTheCookieAndLogoutRevokesItsSession()
    {
        using var client = fixture.OpenClient();
        var browser = new SessionClient(client);
        var original = await SignInAsync(browser);
        var cookie = browser.Refresh;
        using var refresh = await browser.PostAsync("refresh");
        var renewed = await ReadAccessToken(refresh);
        Assert.NotEqual(cookie, browser.Refresh);
        Assert.NotEqual(original, renewed);

        using var valid = await browser.MeAsync(renewed);
        Assert.Equal(HttpStatusCode.OK, valid.StatusCode);
        using var logout = await browser.PostAsync("logout");
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        Assert.Empty(browser.Refresh!);

        using var rejected = await browser.MeAsync(renewed);
        Assert.Equal(HttpStatusCode.Unauthorized, rejected.StatusCode);
        using var replay = await browser.PostAsync("refresh", refreshOverride: cookie);
        Assert.Equal(HttpStatusCode.Unauthorized, replay.StatusCode);
    }

    [Fact]
    public async Task ConcurrentUseOfTheSameCredentialRevokesOnlyThatSession()
    {
        using var client = fixture.OpenClient();
        var first = new SessionClient(client);
        var independent = new SessionClient(client);
        var firstToken = await SignInAsync(first);
        var independentToken = await SignInAsync(independent);
        var consumed = first.Refresh;

        // No shared cookie jar on the wire. Both requests present the same previously issued credential.
        var responses = await Task.WhenAll(
            first.PostAsync("refresh", refreshOverride: consumed),
            first.PostAsync("refresh", refreshOverride: consumed));
        try
        {
            var success = Assert.Single(responses, item => item.StatusCode == HttpStatusCode.OK);
            Assert.Single(responses, item => item.StatusCode == HttpStatusCode.Unauthorized);
            var renewed = await ReadAccessToken(success);
            foreach (var token in new[] { firstToken, renewed })
            {
                using var rejected = await first.MeAsync(token);
                Assert.Equal(HttpStatusCode.Unauthorized, rejected.StatusCode);
            }

            using var unaffected = await independent.MeAsync(independentToken);
            Assert.Equal(HttpStatusCode.OK, unaffected.StatusCode);
        }
        finally
        {
            foreach (var response in responses) response.Dispose();
        }
    }

    [Fact]
    public async Task ExpiredBearerAndExpiredDatabaseSessionAreRejected()
    {
        using var client = fixture.OpenClient();
        var browser = new SessionClient(client);
        var token = await SignInAsync(browser);
        var reader = new JwtSecurityTokenHandler();
        var issued = reader.ReadJwtToken(token);
        var alreadyExpired = new JwtSecurityToken(AuthenticationFixture.Issuer, AuthenticationFixture.Audience,
            issued.Claims.Where(claim => claim.Type is not ("nbf" or "exp" or "iss" or "aud")),
            DateTime.UtcNow.AddMinutes(-10), DateTime.UtcNow.AddMinutes(-1),
            new SigningCredentials(new SymmetricSecurityKey(Convert.FromBase64String(fixture.SigningKey)),
                SecurityAlgorithms.HmacSha256));
        using var expired = await browser.MeAsync(reader.WriteToken(alreadyExpired));
        Assert.Equal(HttpStatusCode.Unauthorized, expired.StatusCode);

        await using var db = fixture.OpenDatabase();
        var id = Guid.Parse(issued.Claims.Single(claim => claim.Type == JwtRegisteredClaimNames.Sid).Value);
        var past = DateTimeOffset.UtcNow.AddMinutes(-1);
        Assert.Equal(1, await db.AuthSessions.Where(session => session.Id == id)
            .ExecuteUpdateAsync(setters => setters.SetProperty(session => session.ExpiresAt, past)));

        using var invalidAccess = await browser.MeAsync(token);
        Assert.Equal(HttpStatusCode.Unauthorized, invalidAccess.StatusCode);
        using var expiredRefresh = await browser.PostAsync("refresh");
        Assert.Equal(HttpStatusCode.Unauthorized, expiredRefresh.StatusCode);
    }

    private async Task<string> SignInAsync(SessionClient browser)
    {
        using var success = await browser.PostAsync("login",
            new { email = AuthenticationFixture.Email(AcademyRoles.Administrator), fixture.Password });
        return await ReadAccessToken(success);
    }

    private static async Task<string> ReadAccessToken(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return body.GetProperty("accessToken").GetString()!;
    }

    private sealed class SessionClient(HttpClient client)
    {
        public string? Refresh { get; private set; }

        public async Task<HttpResponseMessage> PostAsync(string action, object? body = null, string? refreshOverride = null)
        {
            using var tokens = await client.GetAsync("/api/v1/auth/antiforgery");
            Assert.Equal(HttpStatusCode.OK, tokens.StatusCode);
            var antiforgery = tokens.Headers.GetValues("Set-Cookie").Single().Split(';', 2)[0];
            var data = await tokens.Content.ReadFromJsonAsync<JsonElement>();

            using var message = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/auth/{action}");
            if (body is not null) message.Content = JsonContent.Create(body);
            message.Headers.Add("X-CSRF-TOKEN", data.GetProperty("requestToken").GetString()!);
            var cookie = refreshOverride ?? Refresh;
            if (!string.IsNullOrEmpty(cookie)) antiforgery += $"; __Secure-PitchPro-Refresh={cookie}";
            message.Headers.Add("Cookie", antiforgery);
            var response = await client.SendAsync(message);
            if (response.Headers.TryGetValues("Set-Cookie", out var values))
            {
                Refresh = values.Single().Split(';', 2)[0].Split('=', 2)[1];
            }

            return response;
        }

        public async Task<HttpResponseMessage> MeAsync(string? token = null)
        {
            using var message = new HttpRequestMessage(HttpMethod.Get, "/api/v1/me");
            if (token is not null) message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            return await client.SendAsync(message);
        }
    }
}
