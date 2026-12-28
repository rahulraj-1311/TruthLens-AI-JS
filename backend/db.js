import {DatabaseSync} from 'node:sqlite';
import {previewHostname,previewFingerprint} from './preview-identity.js';
import {mkdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createClient} from '@libsql/client/web';

const defaultPath=fileURLToPath(new URL('./data/truthlens.sqlite',import.meta.url));
const schema=[
`CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
 password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')),
 active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now'))
)`,
`CREATE TABLE IF NOT EXISTS sessions (
 id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL
)`,
`CREATE TABLE IF NOT EXISTS analyses (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title TEXT NOT NULL, text TEXT NOT NULL, source_url TEXT, label TEXT NOT NULL,
 confidence REAL NOT NULL, details TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
)`,
`CREATE TABLE IF NOT EXISTS feedback (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 analysis_id INTEGER REFERENCES analyses(id) ON DELETE SET NULL,
 message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewed')),
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
)`,
'CREATE INDEX IF NOT EXISTS analysis_user ON analyses(user_id,created_at)',
'CREATE INDEX IF NOT EXISTS session_user ON sessions(user_id)',
'CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires_at)',
`CREATE TABLE IF NOT EXISTS rate_limits (
 key TEXT PRIMARY KEY, expires_at INTEGER NOT NULL, hits INTEGER NOT NULL
)`,
'CREATE INDEX IF NOT EXISTS rate_limit_expiry ON rate_limits(expires_at)'
];

export function createDatabase({hosted=false,client:injectedClient,filename=process.env.TRUTHLENS_DB||defaultPath}={}){
 if(!hosted){
   if(filename!==':memory:')mkdirSync(path.dirname(filename),{recursive:true});
   const raw=new DatabaseSync(filename);
   raw.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
   raw.exec(schema.join(';\n')+';');
   const execute=(sql,args=[])=>{
     const stmt=raw.prepare(sql);
     // All data queries use SELECT or explicit RETURNING. Mutations report changes.
     if(/^\s*(SELECT|PRAGMA|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql))return {rows:stmt.all(...args),rowsAffected:0};
     const result=stmt.run(...args);
     return {rows:[],rowsAffected:Number(result.changes),lastInsertRowid:Number(result.lastInsertRowid)};
   };
   return {
     kind:'sqlite',
     async ready(){},
     async execute(sql,args=[]){return execute(sql,args)},
     async batch(stmts){
       raw.exec('BEGIN IMMEDIATE');
       try{const results=stmts.map(s=>execute(s.sql,s.args||[]));raw.exec('COMMIT');return results;}
       catch(e){raw.exec('ROLLBACK');throw e;}
     },
     close(){raw.close()}
   };
 }
 let client=injectedClient;
 const {VERCEL_ENV,VERCEL_GIT_COMMIT_REF:branch}=process.env;
 const guarded=(VERCEL_ENV==='preview'&&!branch)||
   (VERCEL_ENV!=='production'&&['midnight-intelligence','motion-intelligence'].includes(branch));
 const rawUrl=process.env.TURSO_DATABASE_URL?.trim();
 const authToken=process.env.TURSO_AUTH_TOKEN?.trim();
 let verified=false;
 if(guarded){
   // Pin supplied independently from the Turso dashboard and the original
   // database-specific token. Never generate it from the deployment settings.
   const host=previewHostname(rawUrl);
   if(!host||!authToken||previewFingerprint(host,authToken)!==process.env.PREVIEW_DATABASE_PIN){
     throw new Error('Preview database identity unverified.');
   }
 }
 if(!client){
   if(!rawUrl||!authToken)throw new Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN on the server.');
   const url=new URL(rawUrl.replace(/^libsql:\/\//i,'https://'));
   if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw new Error('TURSO_DATABASE_URL must be a libsql:// or HTTPS database endpoint.');
   // Use the HTTP-compatible SDK, not a local filesystem replica, on Vercel.
   client=createClient({url:url.toString(),authToken,intMode:'number'});
 }
 // Reuse warm function initialization. If initialization fails, allow the next
 // request to retry instead of caching a rejected promise permanently.
 let readyPromise;
 const ready=()=>readyPromise??=(async()=>{
   if(guarded){
     const result=await client.execute('SELECT 1 AS verified');
     if(result.rows[0]?.verified!==1)throw new Error('Preview database verification failed.');
     verified=true;
   }
   await client.batch(schema,'write');
 })().catch(err=>{readyPromise=undefined;throw err});
 const normalize=r=>({rows:r.rows.map(row=>({...row})),rowsAffected:r.rowsAffected,lastInsertRowid:r.lastInsertRowid==null?undefined:Number(r.lastInsertRowid)});
 return {
   kind:'turso',
   get previewVerified(){return verified;},
   ready,
   async execute(sql,args=[]){await ready();return normalize(await client.execute({sql,args}));},
   async batch(stmts){await ready();return (await client.batch(stmts,'write')).map(normalize);},
   close(){client.close()}
 };
}

export const userPublic=u=>({id:u.id,name:u.name,email:u.email,role:u.role,created_at:u.created_at});
