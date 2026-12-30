using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using PitchPro.Infrastructure.Persistence;
using Xunit;

namespace PitchPro.Tests;

public sealed class SqlServerFixture : IAsyncLifetime
{
    private readonly DbContextOptions<PitchProDbContext> options;
    internal string ConnectionString { get; }

    public SqlServerFixture()
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__PitchPro");
        if (string.IsNullOrWhiteSpace(connection))
        {
            throw new InvalidOperationException("Set ConnectionStrings__PitchPro to a development SQL Server instance.");
        }

        var isolated = new SqlConnectionStringBuilder(connection)
        {
            InitialCatalog = $"PitchProTests_{Guid.NewGuid():N}"
        };
        ConnectionString = isolated.ConnectionString;
        options = new DbContextOptionsBuilder<PitchProDbContext>().UseSqlServer(ConnectionString).Options;
    }

    public PitchProDbContext OpenContext() => new(options);

    public async Task InitializeAsync()
    {
        await using var db = OpenContext();
        await db.Database.MigrateAsync();
    }

    public async Task DisposeAsync()
    {
        await using var db = OpenContext();
        await db.Database.EnsureDeletedAsync();
    }
}
