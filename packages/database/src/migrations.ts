/**
 * Versioned SQL migrations. They are append-only after release. Each entry must
 * be safe to run on an existing database and must preserve old projects.
 *
 * The runner records applied versions in `schema_migrations`. Do not edit a
 * migration that has shipped; add the next version instead.
 */
export type Migration = {
  version: number;
  name: string;
  sql: string;
};

export const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial identity, workspace, app and design storage',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id text PRIMARY KEY,
        email text NOT NULL,
        name text NOT NULL,
        password_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (email);

      CREATE TABLE IF NOT EXISTS workspaces (
        id text PRIMARY KEY,
        name text NOT NULL,
        owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS workspaces_owner_idx ON workspaces (owner_id);

      CREATE TABLE IF NOT EXISTS workspace_members (
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role text NOT NULL DEFAULT 'owner',
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (workspace_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS workspace_members_user_idx ON workspace_members (user_id);

      CREATE TABLE IF NOT EXISTS apps (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        name text NOT NULL,
        category text,
        platform text NOT NULL DEFAULT 'universal',
        icon_asset_id text,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT apps_platform_check CHECK (platform IN ('ios', 'android', 'universal'))
      );
      CREATE INDEX IF NOT EXISTS apps_workspace_idx ON apps (workspace_id);
      CREATE UNIQUE INDEX IF NOT EXISTS apps_workspace_name_unique ON apps (workspace_id, name);

      CREATE TABLE IF NOT EXISTS projects (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        app_id text NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
        name text NOT NULL,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        archived_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS projects_workspace_idx ON projects (workspace_id);
      CREATE INDEX IF NOT EXISTS projects_app_idx ON projects (app_id);

      CREATE TABLE IF NOT EXISTS releases (
        id text PRIMARY KEY,
        project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        name text NOT NULL,
        version text NOT NULL,
        is_initial boolean NOT NULL DEFAULT false,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS releases_project_idx ON releases (project_id);
      CREATE UNIQUE INDEX IF NOT EXISTS releases_project_version_unique ON releases (project_id, version);

      CREATE TABLE IF NOT EXISTS design_revisions (
        id text PRIMARY KEY,
        release_id text NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
        revision integer NOT NULL,
        document jsonb NOT NULL,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        note text,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS design_revisions_release_revision_unique
        ON design_revisions (release_id, revision);
      CREATE INDEX IF NOT EXISTS design_revisions_release_idx ON design_revisions (release_id);

      CREATE TABLE IF NOT EXISTS assets (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        project_id text REFERENCES projects(id) ON DELETE SET NULL,
        kind text NOT NULL DEFAULT 'capture' CHECK (kind IN ('capture', 'starter')),
        original_name text NOT NULL,
        mime_type text NOT NULL,
        byte_size integer NOT NULL,
        width integer NOT NULL,
        height integer NOT NULL,
        sha256 text NOT NULL,
        storage_key text NOT NULL,
        thumbnail_key text NOT NULL,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      );
      CREATE INDEX IF NOT EXISTS assets_workspace_idx ON assets (workspace_id);
      CREATE INDEX IF NOT EXISTS assets_project_idx ON assets (project_id);
      CREATE INDEX IF NOT EXISTS assets_sha_idx ON assets (workspace_id, sha256);
    `,
  },
];
