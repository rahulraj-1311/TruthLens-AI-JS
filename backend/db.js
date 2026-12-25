import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const defaultPath=fileURLToPath(new URL('./data/truthlens.sqlite',import.meta.url));
const dbPath=process.env.TRUTHLENS_DB||defaultPath;
mkdirSync(path.dirname(dbPath),{recursive:true});
export const db=new DatabaseSync(dbPath);
db.exec(`
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
 password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')),
 active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
 id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS analyses (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title TEXT NOT NULL, text TEXT NOT NULL, source_url TEXT, label TEXT NOT NULL,
 confidence REAL NOT NULL, details TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS feedback (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 analysis_id INTEGER REFERENCES analyses(id) ON DELETE SET NULL,
 message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewed')),
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS analysis_user ON analyses(user_id,created_at);
CREATE INDEX IF NOT EXISTS session_user ON sessions(user_id);
`);
export const userPublic=u=>({id:u.id,name:u.name,email:u.email,role:u.role,created_at:u.created_at});
