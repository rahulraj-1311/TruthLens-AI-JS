import {createDatabase} from './db.js';
const args=process.argv.slice(2);
const hosted=args[0]==='--cloud';
const email=args[hosted?1:0]?.trim().toLowerCase();
if(!email){console.error('Usage: npm run admin -- your-email@example.com or npm run admin:cloud -- your-email@example.com');process.exit(1);}
const db=createDatabase({hosted});
try{
 const result=await db.execute("UPDATE users SET role='admin',active=1 WHERE email=?",[email]);
 if(!result.rowsAffected){console.error('No registered user found. Register in the intended app first.');process.exitCode=1;}
 else console.log('Admin access granted on '+(hosted?'Turso Cloud':'local SQLite')+'. Sign out and sign in again.');
}finally{db.close();}
