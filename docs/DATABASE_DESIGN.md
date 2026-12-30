# PitchPro database foundation

The first EF Core migration creates the ASP.NET Core Identity tables and the core academy records. It inserts the five role definitions and a single academy settings row. The second migration adds SQL-backed login sessions and refresh credentials. Fictional accounts can be provisioned separately in Development.

```mermaid
erDiagram
    ASPNET_USERS ||--o| ASPNET_USER_ROLES : assigned
    ASPNET_ROLES ||--o{ ASPNET_USER_ROLES : defines
    ASPNET_USERS ||--o{ AUTH_SESSIONS : signs_in
    AUTH_SESSIONS ||--o{ REFRESH_CREDENTIALS : issues
    ASPNET_USERS o|--o| PLAYERS : signs_in_as
    ASPNET_USERS o|--o| COACHES : signs_in_as
    ASPNET_USERS o|--o| GUARDIANS : signs_in_as
    PLAYERS ||--o{ PLAYER_GUARDIANS : has
    GUARDIANS ||--o{ PLAYER_GUARDIANS : links_to
    TEAMS ||--o{ TEAM_COACHES : assigns
    COACHES ||--o{ TEAM_COACHES : serves
    TEAMS ||--o{ TEAM_MEMBERSHIPS : enrolls
    PLAYERS ||--o{ TEAM_MEMBERSHIPS : joins
```

- Identity uses GUIDs. A unique normalized email identifies an account. The role-assignment index allows one role per account. Account provisioning in level 2 requires a role when creating an account.
- Player, coach, and guardian profiles can exist before their linked accounts. A player can have several guardians. A team can have several coaches.
- Each player has a unique registration number. Each team has a name unique for its season and a configured eligibility date, age range, and capacity.
- A team membership records the jersey number and the dates a player joins and leaves. Filtered unique indexes enforce one open membership per player and prevent two open memberships from using the same jersey on the same team. A transfer will close the old row and add a new one in one transaction.
- Restricted foreign keys preserve roster and profile history. Date-of-birth and eligibility dates use SQL `date`. Membership and registration instants use `datetimeoffset`; services write UTC values.
- Rules involving multiple records, including the guardian requirement for minors, age eligibility, team capacity, and resource access, belong in transactional backend services. The migration installs the database constraints used by those services.

Refresh credentials have a unique hash and retain their consumption time for replay detection while the session is active. Authentication checks the account security stamp, current role and session revocation state. [Authentication contract](AUTHENTICATION.md)
