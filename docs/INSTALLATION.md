# Run the PitchPro backend

Install the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0). Run commands from the repository root. The API uses the SQL Server provider and can connect to an existing SQL Server instance or to the optional local Developer edition container.

## Start SQL Server

For the container, have Docker Desktop running with Linux containers. The `compose.yaml` service listens on loopback port `14333` and keeps data in a named volume. For production, use a dedicated database account, trusted server certificates, and your environment’s secret store.

Set a strong local password. In PowerShell, the prompt masks it when entered.

```powershell
$password = Read-Host 'SQL Server development password' -AsSecureString
$env:PITCHPRO_SQL_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
Remove-Variable password
docker compose up -d --wait sql
$connection = [System.Data.Common.DbConnectionStringBuilder]::new()
$connection['Server'] = '127.0.0.1,14333'
$connection['Database'] = 'PitchPro'
$connection['User ID'] = 'sa'
$connection['Password'] = $env:PITCHPRO_SQL_PASSWORD
$connection['Encrypt'] = 'True'
$connection['TrustServerCertificate'] = 'True'
$env:ConnectionStrings__PitchPro = $connection.ConnectionString
```

For an existing instance, set `ConnectionStrings__PitchPro` to its connection string. Where a SQL Server LocalDB instance is already available on Windows, you can use Windows authentication:

```powershell
$env:ConnectionStrings__PitchPro = 'Server=(localdb)\MSSQLLocalDB;Database=PitchPro;Integrated Security=True;Encrypt=True;TrustServerCertificate=True'
```

Use `TrustServerCertificate=True` only for a local development instance. Keep connection strings and database credentials out of Git.

## Apply the migration and run

```powershell
dotnet tool restore
dotnet build PitchPro.slnx
dotnet ef database update --project src/PitchPro.Infrastructure --startup-project src/PitchPro.Api
dotnet dev-certs https --trust
dotnet run --project src/PitchPro.Api
```

Use [liveness](https://localhost:7048/health/live) to check the process and [readiness](https://localhost:7048/health/ready) to check the database and migration state. The foundation exposes health endpoints only. The development app serves its OpenAPI document at `/openapi/v1.json` for future API routes.

Verify model alignment and generate a reviewable, idempotent SQL script with these commands:

```powershell
dotnet ef migrations has-pending-model-changes --project src/PitchPro.Infrastructure --startup-project src/PitchPro.Api
dotnet ef migrations script --idempotent --project src/PitchPro.Infrastructure --startup-project src/PitchPro.Api --output ./pitchpro-migrations.sql
```

## Run database integration tests

```powershell
dotnet test PitchPro.slnx
```

The suite uses `ConnectionStrings__PitchPro` to connect to the same SQL Server instance, creates a separate database with a generated name, and removes that database after the run. Use a development login with rights to create databases. [EF Core migrations](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying) · [SQL Server containers](https://learn.microsoft.com/sql/linux/install-upgrade/quickstart-install-docker)
