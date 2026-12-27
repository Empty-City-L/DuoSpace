'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'couple.db'));

db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password      TEXT NOT NULL,
    nickname      TEXT NOT NULL,
    avatar        TEXT NOT NULL DEFAULT '🐰',
    avatar_url    TEXT NOT NULL DEFAULT '',
    deleted_at    TEXT NOT NULL DEFAULT '',
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS spaces (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT NOT NULL,
    start_date      TEXT NOT NULL,
    invite_code     TEXT NOT NULL UNIQUE,
    storage_quota_mb INTEGER NOT NULL DEFAULT 512,
    created_at      TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS members (
    space_id      INTEGER NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at     TEXT NOT NULL,
    PRIMARY KEY (space_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token         TEXT PRIMARY KEY,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at    INTEGER NOT NULL,
    expires_at    INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS remember_tokens (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash    TEXT NOT NULL UNIQUE,
    created_at    INTEGER NOT NULL,
    expires_at    INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_sessions (
    token         TEXT PRIMARY KEY,
    created_at    INTEGER NOT NULL,
    expires_at    INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS albums (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    space_id      INTEGER NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
    name          TEXT NOT NULL,
    kind          TEXT NOT NULL DEFAULT 'normal',
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS photos (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    space_id      INTEGER NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    album_id      INTEGER,
    url           TEXT NOT NULL,
    caption       TEXT NOT NULL DEFAULT '',
    taken_on      TEXT NOT NULL,
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notes (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    space_id      INTEGER NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mood          TEXT NOT NULL DEFAULT '🥰',
    content       TEXT NOT NULL,
    audio_url     TEXT NOT NULL DEFAULT '',
    audio_ms      INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS drafts (
    user_id       INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    space_id      INTEGER NOT NULL,
    content       TEXT NOT NULL,
    mood          TEXT NOT NULL DEFAULT '🥰',
    updated_at    INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS welcome_pages (
    space_id      INTEGER PRIMARY KEY REFERENCES spaces(id) ON DELETE CASCADE,
    to_name       TEXT NOT NULL,
    from_name     TEXT NOT NULL,
    title         TEXT NOT NULL,
    message       TEXT NOT NULL,
    updated_at    TEXT NOT NULL
  );

  -- 分享信封：一对一句话，生成 /l/<code> 链接给对方打开
  CREATE TABLE IF NOT EXISTS letters (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    space_id      INTEGER NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code          TEXT NOT NULL UNIQUE,
    style         TEXT NOT NULL DEFAULT 'paper',
    title         TEXT NOT NULL,
    body          TEXT NOT NULL,
    sign          TEXT NOT NULL DEFAULT '',
    to_name       TEXT NOT NULL DEFAULT '',
    opened_at     TEXT,
    opened_count  INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL
  );

  -- 每次打开信件的记录（谁、什么时候、用什么设备）
  CREATE TABLE IF NOT EXISTS letter_opens (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    letter_id  INTEGER NOT NULL REFERENCES letters(id) ON DELETE CASCADE,
    at         TEXT NOT NULL,
    ip         TEXT NOT NULL DEFAULT '',
    ua         TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS todos (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    space_id      INTEGER NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content       TEXT NOT NULL,
    done          INTEGER NOT NULL DEFAULT 0,
    done_by       INTEGER,
    done_at       TEXT,
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS anniversaries (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    space_id      INTEGER NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title         TEXT NOT NULL,
    date          TEXT NOT NULL,
    emoji         TEXT NOT NULL DEFAULT '💗',
    repeat        INTEGER NOT NULL DEFAULT 1,
    photo_url     TEXT NOT NULL DEFAULT '',
    count_mode    TEXT NOT NULL DEFAULT 'countdown',
    include_start_day INTEGER NOT NULL DEFAULT 0,
    show_on_home  INTEGER NOT NULL DEFAULT 1,
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS access_logs (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    at            TEXT NOT NULL,
    ip            TEXT NOT NULL,
    method        TEXT NOT NULL,
    path          TEXT NOT NULL,
    status        INTEGER NOT NULL,
    ms            INTEGER NOT NULL,
    ua            TEXT NOT NULL DEFAULT '',
    user_id       INTEGER
  );

  CREATE TABLE IF NOT EXISTS upload_logs (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    at            TEXT NOT NULL,
    user_id       INTEGER,
    space_id      INTEGER,
    kind          TEXT NOT NULL,
    url           TEXT NOT NULL,
    bytes         INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS auth_logs (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    at            TEXT NOT NULL,
    username      TEXT NOT NULL,
    ip            TEXT NOT NULL,
    action        TEXT NOT NULL,
    success       INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ip_locations (
    ip            TEXT PRIMARY KEY,
    country       TEXT NOT NULL DEFAULT '',
    region        TEXT NOT NULL DEFAULT '',
    city          TEXT NOT NULL DEFAULT '',
    isp           TEXT NOT NULL DEFAULT '',
    org           TEXT NOT NULL DEFAULT '',
    source        TEXT NOT NULL DEFAULT '',
    updated_at    INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS device_hints (
    device_key      TEXT PRIMARY KEY,
    model           TEXT NOT NULL DEFAULT '',
    platform        TEXT NOT NULL DEFAULT '',
    platform_version TEXT NOT NULL DEFAULT '',
    architecture    TEXT NOT NULL DEFAULT '',
    bitness         TEXT NOT NULL DEFAULT '',
    updated_at      INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS device_aliases (
    device_key    TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    updated_at    INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    key           TEXT PRIMARY KEY,
    value         TEXT NOT NULL DEFAULT '',
    updated_at    INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_photos_space ON photos(space_id, taken_on DESC);
  CREATE INDEX IF NOT EXISTS idx_albums_space ON albums(space_id, id);
  CREATE INDEX IF NOT EXISTS idx_notes_space  ON notes(space_id, id DESC);
  CREATE INDEX IF NOT EXISTS idx_todos_space  ON todos(space_id, done, id DESC);
  CREATE INDEX IF NOT EXISTS idx_dates_space  ON anniversaries(space_id, date);
  CREATE INDEX IF NOT EXISTS idx_members_user ON members(user_id);
  CREATE INDEX IF NOT EXISTS idx_photos_url   ON photos(url);
  CREATE INDEX IF NOT EXISTS idx_dates_photo  ON anniversaries(photo_url);
`);

// 老数据库平滑升级：补上「自定义头像」字段
const userColumns = db.prepare('PRAGMA table_info(users)').all();
if (!userColumns.some((column) => column.name === 'avatar_url')) {
  db.exec("ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''");
}
if (!userColumns.some((column) => column.name === 'is_admin')) {
  db.exec('ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0');
}
if (!userColumns.some((column) => column.name === 'totp_secret')) {
  db.exec("ALTER TABLE users ADD COLUMN totp_secret TEXT NOT NULL DEFAULT ''");
}
if (!userColumns.some((column) => column.name === 'totp_enabled')) {
  db.exec('ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0');
}
if (!userColumns.some((column) => column.name === 'deleted_at')) {
  db.exec("ALTER TABLE users ADD COLUMN deleted_at TEXT NOT NULL DEFAULT ''");
}
db.exec('CREATE INDEX IF NOT EXISTS idx_users_deleted ON users(deleted_at)');

// 旧 IP 缓存没有来源字段：标记为空后会在下次设备列表请求时自动重查
const ipLocationColumns = db.prepare('PRAGMA table_info(ip_locations)').all();
if (!ipLocationColumns.some((column) => column.name === 'source')) {
  db.exec("ALTER TABLE ip_locations ADD COLUMN source TEXT NOT NULL DEFAULT ''");
}

// 老数据库平滑升级：每个空间独立存储配额
const spaceColumns = db.prepare('PRAGMA table_info(spaces)').all();
if (!spaceColumns.some((column) => column.name === 'storage_quota_mb')) {
  db.exec('ALTER TABLE spaces ADD COLUMN storage_quota_mb INTEGER NOT NULL DEFAULT 512');
}
// 至少保留一个管理员：第一个注册的账号
db.exec(`
  UPDATE users SET is_admin = 1
  WHERE id = (SELECT MIN(id) FROM users)
    AND (SELECT COUNT(*) FROM users WHERE is_admin = 1) = 0
`);

// 老数据库平滑升级：相册分组
const photoColumns = db.prepare('PRAGMA table_info(photos)').all();
if (!photoColumns.some((column) => column.name === 'album_id')) {
  db.exec('ALTER TABLE photos ADD COLUMN album_id INTEGER');
}

// 老数据库平滑升级：纪念日支持配图
const dateColumns = db.prepare('PRAGMA table_info(anniversaries)').all();
if (!dateColumns.some((column) => column.name === 'photo_url')) {
  db.exec("ALTER TABLE anniversaries ADD COLUMN photo_url TEXT NOT NULL DEFAULT ''");
}
if (!dateColumns.some((column) => column.name === 'count_mode')) {
  db.exec("ALTER TABLE anniversaries ADD COLUMN count_mode TEXT NOT NULL DEFAULT 'countdown'");
}
if (!dateColumns.some((column) => column.name === 'include_start_day')) {
  db.exec('ALTER TABLE anniversaries ADD COLUMN include_start_day INTEGER NOT NULL DEFAULT 0');
}
if (!dateColumns.some((column) => column.name === 'show_on_home')) {
  db.exec('ALTER TABLE anniversaries ADD COLUMN show_on_home INTEGER NOT NULL DEFAULT 1');
}

// 老数据库平滑升级：留言支持语音
const noteColumns = db.prepare('PRAGMA table_info(notes)').all();
if (!noteColumns.some((column) => column.name === 'audio_url')) {
  db.exec("ALTER TABLE notes ADD COLUMN audio_url TEXT NOT NULL DEFAULT ''");
}
if (!noteColumns.some((column) => column.name === 'audio_ms')) {
  db.exec('ALTER TABLE notes ADD COLUMN audio_ms INTEGER NOT NULL DEFAULT 0');
}

function get(sql, ...args) {
  return db.prepare(sql).get(...args);
}

function all(sql, ...args) {
  return db.prepare(sql).all(...args);
}

function run(sql, ...args) {
  return db.prepare(sql).run(...args);
}

module.exports = { db, get, all, run, DATA_DIR, UPLOAD_DIR };
