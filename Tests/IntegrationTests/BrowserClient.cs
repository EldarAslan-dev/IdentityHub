using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace IntegrationTests;

internal sealed class BrowserClient(HttpClient client) : IDisposable
{
    private const string SessionCookie = "__Secure-IdentityHub.Refresh";
    private readonly Dictionary<string, string> cookies = [];
    private string? csrfToken;
    public string? AccessToken { get; set; }

    public string RefreshToken
    {
        get => cookies[SessionCookie];
        set => cookies[SessionCookie] = value;
    }

    public async Task InitAsync()
    {
        using var response = await SendAsync(HttpMethod.Get, "/api/auth/csrf", cookieMutation: false);
        csrfToken = (await JsonAsync(response, HttpStatusCode.OK)).GetProperty("requestToken").GetString();
    }

    public async Task LoginAsync(string email, string password)
    {
        await InitAsync();
        using var response = await SendAsync(HttpMethod.Post, "/api/auth/login", new { email, password }, cookieMutation: true);
        AccessToken = (await JsonAsync(response, HttpStatusCode.OK)).GetProperty("accessToken").GetString();
        Assert.True(cookies.ContainsKey(SessionCookie));
    }

    public async Task<HttpResponseMessage> SendAsync(HttpMethod method, string path, object? body = null,
        bool cookieMutation = false, string? origin = null, bool omitCsrf = false, bool updateCookies = true)
    {
        using var request = new HttpRequestMessage(method, path);
        request.Content = body is null ? null : JsonContent.Create(body);
        if (AccessToken is not null && !cookieMutation && path != "/api/auth/csrf")
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", AccessToken);
        }

        if (cookieMutation)
        {
            request.Headers.TryAddWithoutValidation("Origin", origin ?? IdentityHubFactory.Origin);
            if (!omitCsrf && csrfToken is not null)
            {
                request.Headers.TryAddWithoutValidation("X-CSRF-TOKEN", csrfToken);
            }
        }

        var sentCookies = cookies.Where(cookie => cookie.Key != SessionCookie || path.StartsWith("/api/auth/", StringComparison.Ordinal));
        request.Headers.TryAddWithoutValidation("Cookie", string.Join("; ", sentCookies.Select(cookie => $"{cookie.Key}={cookie.Value}")));
        var response = await client.SendAsync(request);
        if (updateCookies && response.Headers.TryGetValues("Set-Cookie", out var values))
        {
            foreach (var value in values)
            {
                var pair = value.Split(';', 2)[0].Split('=', 2);
                if (pair[1].Length == 0)
                {
                    cookies.Remove(pair[0]);
                }
                else
                {
                    cookies[pair[0]] = pair[1];
                }
            }
        }

        return response;
    }

    public static async Task<JsonElement> JsonAsync(HttpResponseMessage response, HttpStatusCode expected)
    {
        Assert.Equal(expected, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    public void Dispose() => client.Dispose();
}
