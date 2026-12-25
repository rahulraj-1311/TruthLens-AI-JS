import {db} from './db.js';
const email=process.argv[2]?.trim().toLowerCase();
if(!email){console.error('Usage: npm run admin -- your-email@example.com');process.exit(1)}
const result=db.prepare("UPDATE users SET role='admin',active=1 WHERE email=?").run(email);
if(!result.changes){console.error('No registered user found. Register in the app first.');process.exit(1)}
console.log('Admin access granted. Sign out and sign in if necessary.');
