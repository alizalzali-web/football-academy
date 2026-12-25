using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using PitchPro.Infrastructure.Persistence;
using Xunit;

namespace PitchPro.Tests;

public sealed class SqlServerFixture : IAsyncLifetime
{
    private readonly DbContextOptions<PitchProDbContext> options;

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
        options = new DbContextOptionsBuilder<PitchProDbContext>().UseSqlServer(isolated.ConnectionString).Options;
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
