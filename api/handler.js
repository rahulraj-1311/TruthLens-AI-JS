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
    console.error('TruthLens server configuration error:',err.name||'Error');
    res.statusCode=503;
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    res.end(JSON.stringify({error:'The backend is not configured. The site owner should check Vercel environment variables and logs.'}));
  }
}
