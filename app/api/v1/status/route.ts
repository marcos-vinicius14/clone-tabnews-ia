import { withDatabase } from "../../../../infra/database";

type ServerVersionRow = {
  server_version: string;
};

type MaxConnectionsRow = {
  max_connections: string;
};

type OpenedConnectionsRow = {
  opened_connections: number;
};

export async function GET() {
  const updatedAt = new Date().toISOString();

  const database = await withDatabase(async (sql) => {
    const [versionRow] = await sql<ServerVersionRow[]>`SHOW server_version;`;
    const [maxConnectionsRow] = await sql<
      MaxConnectionsRow[]
    >`SHOW max_connections;`;
    const [openedConnectionsRow] = await sql<OpenedConnectionsRow[]>`
      SELECT count(*)::int AS opened_connections
      FROM pg_stat_activity
      WHERE datname = current_database();
    `;

    return {
      version: versionRow.server_version,
      max_connections: Number.parseInt(maxConnectionsRow.max_connections, 10),
      opened_connections: openedConnectionsRow.opened_connections,
    };
  });

  return Response.json({
    updated_at: updatedAt,
    dependencies: {
      database,
    },
  });
}
