// Vercel Node.js entry point. The Express application is created only when
// requested, never starts a listening socket, and does not write local data.
import {createApp} from '../backend/server.js';
import {restoreApiPath} from '../backend/vercel-routing.js';

let app;
export default function handler(req,res){
  try{
    app ||= createApp({hosted:true});
    // Vercel's rewrite normally leaves the original URI intact. If the
    // runtime exposes the rewrite destination instead, recover the route
    // using the explicit parameter in vercel.json.
    restoreApiPath(req);
    return app(req,res);
  }catch(err){
    const knownErrors = [
    'Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN on the server.',
    'Set a strong JWT_SECRET (at least 32 bytes) on the server.',
    'APP_ORIGIN must be an HTTPS origin, without a path.',
    'TURSO_DATABASE_URL must be a libsql:// or HTTPS database endpoint.',
    'Invalid model file. Stop the app and run npm run train.',
    'No allowed HTTPS host. Set APP_ORIGIN in Vercel.'
];

console.error('TruthLens diagnostics:', {
    reason: knownErrors.includes(err.message)
        ? err.message
        : 'Unexpected startup error',
    databaseURLPresent: !!process.env.TURSO_DATABASE_URL,
    databaseTokenPresent: !!process.env.TURSO_AUTH_TOKEN,
    jwtSecretValid: Buffer.byteLength(process.env.JWT_SECRET || '') >= 32,
    appOriginCorrect: process.env.APP_ORIGIN === 'https://truthlens-ai-js.vercel.app',
    errorType: err.name,
    location: err.stack?.split('\n')
        .filter(line => line.trim().startsWith('at '))
        .slice(0, 4)
});
    res.statusCode=503;
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    res.end(JSON.stringify({error:'The backend is not configured. The site owner should check Vercel environment variables and logs.'}));
  }
}
