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
  {
    version: 2,
    name: 'templates, brand kits, fonts, asset folders and tags',
    sql: `
      CREATE TABLE IF NOT EXISTS templates (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        name text NOT NULL,
        description text NOT NULL DEFAULT '',
        category text NOT NULL DEFAULT 'productivity',
        style text NOT NULL DEFAULT 'minimal',
        tags jsonb NOT NULL DEFAULT '[]'::jsonb,
        platforms jsonb NOT NULL DEFAULT '[]'::jsonb,
        device_families jsonb NOT NULL DEFAULT '[]'::jsonb,
        status text NOT NULL DEFAULT 'draft',
        current_version integer NOT NULL DEFAULT 1,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT templates_status_check CHECK (status IN ('draft', 'published'))
      );
      CREATE INDEX IF NOT EXISTS templates_workspace_idx ON templates (workspace_id);
      CREATE INDEX IF NOT EXISTS templates_status_idx ON templates (status);
      CREATE UNIQUE INDEX IF NOT EXISTS templates_workspace_name_unique ON templates (workspace_id, name);

      CREATE TABLE IF NOT EXISTS template_versions (
        id text PRIMARY KEY,
        template_id text NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
        version integer NOT NULL,
        document jsonb NOT NULL,
        changelog text,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS template_versions_template_version_unique
        ON template_versions (template_id, version);
      CREATE INDEX IF NOT EXISTS template_versions_template_idx ON template_versions (template_id);

      CREATE TABLE IF NOT EXISTS template_favorites (
        user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        template_id text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, template_id)
      );

      CREATE TABLE IF NOT EXISTS brand_kits (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        name text NOT NULL,
        description text NOT NULL DEFAULT '',
        tokens jsonb NOT NULL,
        logo_asset_id text REFERENCES assets(id) ON DELETE SET NULL,
        app_icon_asset_id text REFERENCES assets(id) ON DELETE SET NULL,
        font_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS brand_kits_workspace_idx ON brand_kits (workspace_id);
      CREATE UNIQUE INDEX IF NOT EXISTS brand_kits_workspace_name_unique ON brand_kits (workspace_id, name);

      CREATE TABLE IF NOT EXISTS font_assets (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        family text NOT NULL,
        weight integer NOT NULL DEFAULT 400,
        style text NOT NULL DEFAULT 'normal',
        license text NOT NULL,
        license_acknowledged boolean NOT NULL DEFAULT false,
        storage_key text NOT NULL,
        mime_type text NOT NULL,
        byte_size integer NOT NULL,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS font_assets_workspace_idx ON font_assets (workspace_id);

      CREATE TABLE IF NOT EXISTS asset_folders (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        name text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS asset_folders_workspace_name_unique
        ON asset_folders (workspace_id, name);

      ALTER TABLE assets ADD COLUMN IF NOT EXISTS folder_id text REFERENCES asset_folders(id) ON DELETE SET NULL;
      ALTER TABLE assets ADD COLUMN IF NOT EXISTS tags jsonb NOT NULL DEFAULT '[]'::jsonb;
      CREATE INDEX IF NOT EXISTS assets_folder_idx ON assets (folder_id);
    `,
  },
  {
    version: 3,
    name: 'store validation and export jobs',
    sql: `
      CREATE TABLE IF NOT EXISTS export_jobs (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        release_id text NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
        revision_id text NOT NULL REFERENCES design_revisions(id) ON DELETE CASCADE,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        status text NOT NULL DEFAULT 'queued',
        progress integer NOT NULL DEFAULT 0,
        request jsonb NOT NULL,
        snapshot jsonb NOT NULL,
        specification_versions jsonb NOT NULL DEFAULT '[]'::jsonb,
        file_count integer NOT NULL DEFAULT 0,
        checks jsonb,
        manifest jsonb,
        result_key text,
        zip_key text,
        zip_bytes integer,
        zip_checksum text,
        error text,
        cancel_requested boolean NOT NULL DEFAULT false,
        idempotency_key text,
        expires_at timestamptz,
        started_at timestamptz,
        completed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT export_jobs_status_check CHECK (status IN ('queued', 'processing', 'completed', 'failed', 'cancelled'))
      );
      CREATE INDEX IF NOT EXISTS export_jobs_workspace_idx ON export_jobs (workspace_id);
      CREATE INDEX IF NOT EXISTS export_jobs_project_idx ON export_jobs (project_id);
      CREATE INDEX IF NOT EXISTS export_jobs_release_idx ON export_jobs (release_id);
      CREATE INDEX IF NOT EXISTS export_jobs_status_idx ON export_jobs (status);
      CREATE UNIQUE INDEX IF NOT EXISTS export_jobs_idempotency_unique
        ON export_jobs (workspace_id, idempotency_key);

      CREATE TABLE IF NOT EXISTS export_files (
        id text PRIMARY KEY,
        job_id text NOT NULL REFERENCES export_jobs(id) ON DELETE CASCADE,
        path text NOT NULL,
        "order" integer NOT NULL,
        store_id text NOT NULL,
        target_id text NOT NULL,
        locale text NOT NULL,
        format text NOT NULL,
        width integer NOT NULL,
        height integer NOT NULL,
        byte_size integer NOT NULL,
        checksum text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS export_files_job_path_unique ON export_files (job_id, path);
      CREATE INDEX IF NOT EXISTS export_files_job_idx ON export_files (job_id);
    `,
  },
  {
    version: 4,
    name: 'release management, checkpoints and reused export outputs',
    sql: `
      ALTER TABLE releases ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT '';
      ALTER TABLE releases ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';
      ALTER TABLE releases ADD COLUMN IF NOT EXISTS archived_at timestamptz;
      ALTER TABLE releases ADD COLUMN IF NOT EXISTS duplicated_from_id text;
      CREATE INDEX IF NOT EXISTS releases_status_idx ON releases (status);

      CREATE TABLE IF NOT EXISTS release_checkpoints (
        id text PRIMARY KEY,
        release_id text NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
        revision_id text NOT NULL REFERENCES design_revisions(id) ON DELETE CASCADE,
        name text NOT NULL,
        notes text,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS release_checkpoints_release_idx ON release_checkpoints (release_id);
      CREATE UNIQUE INDEX IF NOT EXISTS release_checkpoints_release_name_unique
        ON release_checkpoints (release_id, name);

      ALTER TABLE export_jobs ADD COLUMN IF NOT EXISTS baseline_job_id text;
      ALTER TABLE export_jobs ADD COLUMN IF NOT EXISTS reused_file_count integer NOT NULL DEFAULT 0;
    `,
  },
  {
    version: 5,
    name: 'public site administration, versioned specs and audit trail',
    sql: `
      ALTER TABLE users ADD COLUMN IF NOT EXISTS platform_role text NOT NULL DEFAULT 'member';
      ALTER TABLE users DROP CONSTRAINT IF EXISTS users_platform_role_check;
      ALTER TABLE users ADD CONSTRAINT users_platform_role_check
        CHECK (platform_role IN ('member', 'admin'));

      CREATE TABLE IF NOT EXISTS audit_events (
        id text PRIMARY KEY,
        actor_id text REFERENCES users(id) ON DELETE SET NULL,
        actor_email text,
        workspace_id text REFERENCES workspaces(id) ON DELETE SET NULL,
        action text NOT NULL,
        entity_type text NOT NULL,
        entity_id text,
        summary text NOT NULL DEFAULT '',
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        ip_address text,
        user_agent text,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS audit_events_actor_idx ON audit_events (actor_id);
      CREATE INDEX IF NOT EXISTS audit_events_action_idx ON audit_events (action);
      CREATE INDEX IF NOT EXISTS audit_events_entity_idx ON audit_events (entity_type, entity_id);
      CREATE INDEX IF NOT EXISTS audit_events_created_idx ON audit_events (created_at);

      CREATE TABLE IF NOT EXISTS store_spec_versions (
        id text PRIMARY KEY,
        store_id text NOT NULL,
        version text NOT NULL,
        status text NOT NULL DEFAULT 'draft',
        specification jsonb NOT NULL,
        checksum text NOT NULL,
        changelog text NOT NULL DEFAULT '',
        based_on_version text,
        created_by text REFERENCES users(id) ON DELETE SET NULL,
        published_by text REFERENCES users(id) ON DELETE SET NULL,
        published_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT store_spec_versions_status_check
          CHECK (status IN ('draft', 'published', 'archived'))
      );
      CREATE UNIQUE INDEX IF NOT EXISTS store_spec_versions_store_version_unique
        ON store_spec_versions (store_id, version);
      CREATE INDEX IF NOT EXISTS store_spec_versions_status_idx ON store_spec_versions (status);

      CREATE TABLE IF NOT EXISTS device_asset_versions (
        id text PRIMARY KEY,
        frame_id text NOT NULL,
        version integer NOT NULL,
        status text NOT NULL DEFAULT 'draft',
        metadata jsonb NOT NULL,
        based_on_version integer NOT NULL DEFAULT 1,
        changelog text NOT NULL DEFAULT '',
        created_by text REFERENCES users(id) ON DELETE SET NULL,
        published_by text REFERENCES users(id) ON DELETE SET NULL,
        published_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT device_asset_versions_status_check
          CHECK (status IN ('draft', 'published', 'archived'))
      );
      CREATE UNIQUE INDEX IF NOT EXISTS device_asset_versions_frame_version_unique
        ON device_asset_versions (frame_id, version);
      CREATE INDEX IF NOT EXISTS device_asset_versions_status_idx ON device_asset_versions (status);

      CREATE TABLE IF NOT EXISTS platform_templates (
        id text PRIMARY KEY,
        slug text NOT NULL,
        name text NOT NULL,
        description text NOT NULL DEFAULT '',
        category text NOT NULL DEFAULT 'productivity',
        style text NOT NULL DEFAULT 'minimal',
        tags jsonb NOT NULL DEFAULT '[]'::jsonb,
        platforms jsonb NOT NULL DEFAULT '[]'::jsonb,
        device_families jsonb NOT NULL DEFAULT '[]'::jsonb,
        status text NOT NULL DEFAULT 'draft',
        current_version integer NOT NULL DEFAULT 1,
        license text NOT NULL DEFAULT 'original',
        source_builtin_id text,
        preview_generated_at timestamptz,
        created_by text REFERENCES users(id) ON DELETE SET NULL,
        updated_by text REFERENCES users(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT platform_templates_status_check
          CHECK (status IN ('draft', 'review', 'published', 'archived'))
      );
      CREATE UNIQUE INDEX IF NOT EXISTS platform_templates_slug_unique ON platform_templates (slug);
      CREATE INDEX IF NOT EXISTS platform_templates_status_idx ON platform_templates (status);

      CREATE TABLE IF NOT EXISTS platform_template_versions (
        id text PRIMARY KEY,
        template_id text NOT NULL REFERENCES platform_templates(id) ON DELETE CASCADE,
        version integer NOT NULL,
        document jsonb NOT NULL,
        preview jsonb NOT NULL DEFAULT '{}'::jsonb,
        changelog text NOT NULL DEFAULT '',
        created_by text REFERENCES users(id) ON DELETE SET NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS platform_template_versions_template_version_unique
        ON platform_template_versions (template_id, version);

      CREATE TABLE IF NOT EXISTS content_blocks (
        key text PRIMARY KEY,
        title text NOT NULL,
        body text NOT NULL DEFAULT '',
        updated_by text REFERENCES users(id) ON DELETE SET NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `,
  },
  {
    version: 6,
    name: 'AI consent, usage monitoring and suggestion decisions',
    sql: `
      CREATE TABLE IF NOT EXISTS ai_consents (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        policy_version text NOT NULL,
        scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
        granted_at timestamptz NOT NULL DEFAULT now(),
        revoked_at timestamptz
      );
      CREATE UNIQUE INDEX IF NOT EXISTS ai_consents_workspace_user_unique
        ON ai_consents (workspace_id, user_id);
      CREATE INDEX IF NOT EXISTS ai_consents_workspace_idx ON ai_consents (workspace_id);

      CREATE TABLE IF NOT EXISTS ai_usage_events (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        feature text NOT NULL,
        provider text NOT NULL,
        model text NOT NULL,
        status text NOT NULL,
        prompt_tokens integer NOT NULL DEFAULT 0,
        completion_tokens integer NOT NULL DEFAULT 0,
        latency_ms integer NOT NULL DEFAULT 0,
        request_hash text NOT NULL DEFAULT '',
        error text,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT ai_usage_events_status_check CHECK (status IN ('success', 'failed', 'blocked'))
      );
      CREATE INDEX IF NOT EXISTS ai_usage_workspace_idx ON ai_usage_events (workspace_id);
      CREATE INDEX IF NOT EXISTS ai_usage_feature_idx ON ai_usage_events (feature);
      CREATE INDEX IF NOT EXISTS ai_usage_created_idx ON ai_usage_events (created_at);

      CREATE TABLE IF NOT EXISTS ai_suggestion_decisions (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        feature text NOT NULL,
        suggestion_id text NOT NULL,
        decision text NOT NULL,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT ai_suggestion_decisions_decision_check
          CHECK (decision IN ('accepted', 'rejected', 'undone'))
      );
      CREATE INDEX IF NOT EXISTS ai_decisions_workspace_idx
        ON ai_suggestion_decisions (workspace_id);
    `,
  },
  {
    version: 7,
    name: 'encrypted store connections and publish jobs',
    sql: `
      CREATE TABLE IF NOT EXISTS store_connections (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        store_id text NOT NULL,
        name text NOT NULL,
        status text NOT NULL DEFAULT 'connected',
        auth_type text NOT NULL,
        account_label text NOT NULL DEFAULT '',
        scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
        credentials_ciphertext text,
        credentials_iv text,
        credentials_tag text,
        key_version integer NOT NULL DEFAULT 1,
        verified_at timestamptz,
        last_error text,
        revoked_at timestamptz,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT store_connections_store_check
          CHECK (store_id IN ('apple-app-store', 'google-play')),
        CONSTRAINT store_connections_status_check
          CHECK (status IN ('connected', 'error', 'revoked', 'disconnected')),
        CONSTRAINT store_connections_auth_check
          CHECK (auth_type IN ('apple-api-key', 'google-service-account'))
      );
      CREATE INDEX IF NOT EXISTS store_connections_workspace_idx
        ON store_connections (workspace_id);
      CREATE INDEX IF NOT EXISTS store_connections_store_idx
        ON store_connections (store_id);
      CREATE UNIQUE INDEX IF NOT EXISTS store_connections_workspace_store_name_unique
        ON store_connections (workspace_id, store_id, name);

      CREATE TABLE IF NOT EXISTS store_connection_apps (
        id text PRIMARY KEY,
        connection_id text NOT NULL REFERENCES store_connections(id) ON DELETE CASCADE,
        app_id text NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
        remote_app_id text NOT NULL,
        remote_app_name text NOT NULL,
        platform text NOT NULL DEFAULT 'universal',
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS store_connection_apps_connection_app_unique
        ON store_connection_apps (connection_id, app_id);
      CREATE INDEX IF NOT EXISTS store_connection_apps_connection_idx
        ON store_connection_apps (connection_id);
      CREATE INDEX IF NOT EXISTS store_connection_apps_app_idx
        ON store_connection_apps (app_id);

      CREATE TABLE IF NOT EXISTS store_listing_cache (
        id text PRIMARY KEY,
        connection_id text NOT NULL REFERENCES store_connections(id) ON DELETE CASCADE,
        remote_app_id text NOT NULL,
        listing_id text NOT NULL,
        listing_name text NOT NULL,
        remote_app_name text NOT NULL,
        inventory jsonb NOT NULL,
        fetched_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS store_listing_cache_connection_listing_unique
        ON store_listing_cache (connection_id, remote_app_id, listing_id);
      CREATE INDEX IF NOT EXISTS store_listing_cache_connection_idx
        ON store_listing_cache (connection_id);

      CREATE TABLE IF NOT EXISTS publish_jobs (
        id text PRIMARY KEY,
        workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        project_id text NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        release_id text NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
        export_job_id text NOT NULL REFERENCES export_jobs(id) ON DELETE CASCADE,
        connection_id text NOT NULL REFERENCES store_connections(id) ON DELETE RESTRICT,
        created_by text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        status text NOT NULL DEFAULT 'queued',
        progress integer NOT NULL DEFAULT 0,
        request jsonb NOT NULL,
        plan jsonb NOT NULL,
        plan_hash text NOT NULL,
        error text,
        cancel_requested boolean NOT NULL DEFAULT false,
        retry_count integer NOT NULL DEFAULT 0,
        max_attempts integer NOT NULL DEFAULT 3,
        idempotency_key text,
        next_attempt_at timestamptz,
        started_at timestamptz,
        completed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT publish_jobs_status_check
          CHECK (status IN ('queued', 'processing', 'completed', 'partial', 'failed', 'cancelled'))
      );
      CREATE INDEX IF NOT EXISTS publish_jobs_workspace_idx ON publish_jobs (workspace_id);
      CREATE INDEX IF NOT EXISTS publish_jobs_project_idx ON publish_jobs (project_id);
      CREATE INDEX IF NOT EXISTS publish_jobs_release_idx ON publish_jobs (release_id);
      CREATE INDEX IF NOT EXISTS publish_jobs_connection_idx ON publish_jobs (connection_id);
      CREATE INDEX IF NOT EXISTS publish_jobs_status_idx ON publish_jobs (status);
      CREATE UNIQUE INDEX IF NOT EXISTS publish_jobs_idempotency_unique
        ON publish_jobs (workspace_id, idempotency_key);

      CREATE TABLE IF NOT EXISTS publish_targets (
        id text PRIMARY KEY,
        job_id text NOT NULL REFERENCES publish_jobs(id) ON DELETE CASCADE,
        group_key text NOT NULL,
        target_id text NOT NULL,
        device_class text NOT NULL,
        display_type text NOT NULL,
        store_locale text NOT NULL,
        status text NOT NULL DEFAULT 'pending',
        total_operations integer NOT NULL DEFAULT 0,
        completed_operations integer NOT NULL DEFAULT 0,
        failed_operations integer NOT NULL DEFAULT 0,
        remote_group_id text,
        error text,
        started_at timestamptz,
        completed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT publish_targets_status_check
          CHECK (status IN ('pending', 'uploading', 'verifying', 'completed', 'failed', 'skipped'))
      );
      CREATE UNIQUE INDEX IF NOT EXISTS publish_targets_job_group_unique
        ON publish_targets (job_id, group_key);
      CREATE INDEX IF NOT EXISTS publish_targets_job_idx ON publish_targets (job_id);
      CREATE INDEX IF NOT EXISTS publish_targets_status_idx ON publish_targets (status);
    `,
  },
];
