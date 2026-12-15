import Database from 'better-sqlite3';
import fs from 'fs';

const dbPath = '/mnt/cdn/FFC/database/ffc.db';

fs.mkdirSync('/mnt/cdn/FFC/database', { recursive: true });

const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL DEFAULT (unixepoch()),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS email_otps (
        email TEXT PRIMARY KEY,
        otp_hash TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL DEFAULT (unixepoch())
    )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE (user_id, stored_name)
  );
`);

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_media_user_id
  ON media(user_id);

  CREATE INDEX IF NOT EXISTS idx_media_user_type_created
  ON media(user_id, media_type, created_at DESC);
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS folders (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_folder_id TEXT REFERENCES folders(id),
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  );
`);

db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_folders_root_name
    ON folders (user_id, name)
    WHERE parent_folder_id IS NULL;

  CREATE UNIQUE INDEX IF NOT EXISTS idx_folders_nested_name
    ON folders (user_id, parent_folder_id, name)
    WHERE parent_folder_id IS NOT NULL;
`);

db.transaction(() => {
  const columns = db.prepare('PRAGMA table_info(media)').all() as { name: string }[];

  if (!columns.some((column) => column.name === 'folder_id')) {
    db.exec(`
      ALTER TABLE media
      ADD COLUMN folder_id TEXT REFERENCES folders(id) ON DELETE CASCADE
    `);
  }
}).immediate();

export default db;