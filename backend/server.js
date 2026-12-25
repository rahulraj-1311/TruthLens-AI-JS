import express from 'express';
import helmet from 'helmet';
import {rateLimit} from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import {randomUUID,createHmac} from 'node:crypto';
import {isIP} from 'node:net';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createDatabase,userPublic} from './db.js';
import {extractArticle,parsePublicUrl} from './extract.js';
import {loadModel,createPredictor,demoData,trainModel} from '../ml-model/classifier.js';

const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const str=(value,max,min=1)=>{
  if(typeof value!=='string'||value.trim().length<min||value.trim().length>max)throw fail(`Enter text with ${min}–${max} characters.`);
  return value.trim();
};
const emailOf=v=>{
  const email=str(v,254).toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw fail('Enter a valid email address.');
  return email;
};
const passwordOf=v=>{
  if(typeof v!=='string'||v.length<10||Buffer.byteLength(v,'utf8')>72)throw fail('Password must have at least 10 characters and at most 72 UTF-8 bytes.');
  return v;
};
const idOf=v=>{
  const id=Number(v);if(!Number.isSafeInteger(id)||id<1)throw fail('Invalid record ID.');
  return id;
};
const databaseHosts=()=>new Set([
  process.env.APP_ORIGIN,process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL
].filter(Boolean).map(v=>{
  const u=new URL(v.includes('://')?v:'https://'+v);
  if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw new Error('APP_ORIGIN must be an HTTPS origin, without a path.');
  return u.host.toLowerCase();
}));

export function createApp({hosted=false,port=Number(process.env.PORT||4173),secret=process.env.JWT_SECRET,
  db=createDatabase({hosted}),hosts=hosted?databaseHosts():new Set(['localhost:'+port,'127.0.0.1:'+port,'[::1]:'+port]),
  model:providedModel}={}){
 if(!secret||(hosted&&Buffer.byteLength(secret)<32))throw new Error('Set a strong JWT_SECRET (at least 32 bytes) on the server.');
 if(!hosts.size)throw new Error('No allowed HTTPS host. Set APP_ORIGIN in Vercel.');
 let trainedModel=providedModel;
 if(!trainedModel){
   try{trainedModel=loadModel();}
   catch(err){
     if(!hosted||err.code!=='ENOENT')throw err;
     // Vercel normally bundles the model trained at build time. If it is absent,
     // train the same small synthetic demo in memory without writing to disk.
     trainedModel=trainModel(demoData(),{demo:true,source:'Bundled synthetic demonstration data'});
   }
 }
 const predict=createPredictor(trainedModel);
 const app=express();
 app.disable('x-powered-by');
 const dist=fileURLToPath(new URL('../frontend/dist',import.meta.url));
 const allowedExtractionHosts = new Set(
  (process.env.EXTRACTION_HOSTS || '')
    .split(',')
    .map(host => host.trim().toLowerCase())
    .filter(Boolean)
);

const deployment = {
  mode: hosted ? 'hosted' : 'local',
  storage: hosted ? 'Turso Cloud' : 'SQLite',
  extraction: !hosted || allowedExtractionHosts.size > 0
};
 const get=async(sql,...args)=>(await db.execute(sql,args)).rows[0];
 const all=async(sql,...args)=>(await db.execute(sql,args)).rows;
 const run=(sql,...args)=>db.execute(sql,args);
 const batch=(...stmts)=>db.batch(stmts.map(([sql,...args])=>({sql,args})));
 const cookieOptions={httpOnly:true,sameSite:'strict',secure:hosted,path:'/',maxAge:8*60*60*1000};
 const issuer=hosted?'truthlens-hosted':'truthlens-local';

 app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'","data:"],connectSrc:["'self'"],upgradeInsecureRequests:hosted?[]:null}},strictTransportSecurity:hosted?undefined:false}));
 app.use('/api',(req,res,next)=>{
   res.set('Cache-Control','no-store');
   const host=String(req.headers.host||'').toLowerCase();
   if(!hosts.has(host))return res.status(403).json({error:hosted?'This site address is not configured. Open the official project URL.':'Use the local app address shown in the terminal.'});
   if(!['GET','HEAD','OPTIONS'].includes(req.method)){
     const origin=req.headers.origin;
     if(origin&&origin!==(hosted?'https://':'http://')+host)return res.status(403).json({error:'Cross-origin request blocked.'});
     if(req.headers['sec-fetch-site']==='cross-site')return res.status(403).json({error:'Cross-site request blocked.'});
     if(!req.is('application/json'))return res.status(415).json({error:'Use application/json.'});
     // Guard even when a serverless runtime has already parsed the incoming body.
     if(Number(req.headers['content-length']||0)>128*1024)return res.status(413).json({error:'Request body is too large.'});
   }
   next();
 });
 app.use(express.json({limit:'128kb'}),cookieParser());
 app.use('/api',(req,res,next)=>{
   if(req.body!==undefined&&(typeof req.body!=='object'||req.body===null||Array.isArray(req.body)))return res.status(400).json({error:'Expected a JSON object.'});
   if(req.body!==undefined&&Buffer.byteLength(JSON.stringify(req.body),'utf8')>128*1024)return res.status(413).json({error:'Request body is too large.'});
   next();
 });
 // Vercel replaces the forwarding IP headers with the platform-observed IP.
 // Store only a keyed hash, not the raw IP. Atomic counters are shared across
 // serverless instances; local requests continue using the in-process limiter.
 let cleanupAfter=0;
 function limit(name,max,windowMs=60_000){
   if(!hosted)return rateLimit({windowMs,limit:max,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many requests. Please wait and try again.'}});
   return async(req,res,next)=>{
     const forwarded=String(req.headers['x-vercel-forwarded-for']||'').trim();
     const fallback=String(req.socket.remoteAddress||'');
     const ip=isIP(forwarded)?forwarded:isIP(fallback)?fallback:'unknown';
     const now=Date.now(),window=Math.floor(now/windowMs),expiresAt=(window+1)*windowMs;
     const key=createHmac('sha256',secret).update(name+'|'+ip+'|'+window).digest('hex');
     const row=await get(`INSERT INTO rate_limits(key,expires_at,hits) VALUES(?,?,1)
       ON CONFLICT(key) DO UPDATE SET hits=MIN(hits+1,?)
       RETURNING hits`,key,expiresAt,max+1);
     if(now>cleanupAfter){
       // Cleanup is opportunistic and bounded. No unhandled background promises.
       cleanupAfter=now+10*60_000;
       await run('DELETE FROM rate_limits WHERE key IN (SELECT key FROM rate_limits WHERE expires_at < ? LIMIT 1000)',now);
     }
     if(row.hits>max){res.set('Retry-After',String(Math.max(1,Math.ceil((expiresAt-now)/1000))));return res.status(429).json({error:'Too many requests. Please wait and try again.'});}
     next();
   };
 }
 app.use('/api',limit('api',180));
 const authLimit=limit('auth',12,10*60_000);
 const analyzeLimit=limit('analyze',30);
 const extractLimit=limit('extract',8);
 async function authenticate(req,res,next){
   const raw=req.cookies.truthlens_session;if(!raw)return next();
   let p;
   try{p=jwt.verify(raw,secret,{algorithms:['HS256'],issuer,audience:'truthlens-web'});}catch{return next();}
   if(typeof p.jti!=='string'||typeof p.sub!=='string')return next();
   const session=await get('SELECT user_id FROM sessions WHERE id=? AND expires_at>?',p.jti,Date.now());
   if(session&&String(session.user_id)===p.sub){
     const user=await get('SELECT * FROM users WHERE id=? AND active=1',session.user_id);
     if(user){req.user=user;req.sid=p.jti;}
   }
   next();
 }
 app.use('/api',authenticate);
 const required=(req,res,next)=>req.user?next():res.status(401).json({error:'Sign in to continue.'});
 const admin=(req,res,next)=>req.user?.role==='admin'?next():res.status(403).json({error:'Admin access is required.'});
 async function login(res,user){
   const jti=randomUUID(),now=Date.now();
   await batch(['DELETE FROM sessions WHERE id IN (SELECT id FROM sessions WHERE expires_at<? LIMIT 500)',now],
     ['INSERT INTO sessions(id,user_id,expires_at) VALUES(?,?,?)',jti,user.id,now+cookieOptions.maxAge]);
   const token=jwt.sign({},secret,{algorithm:'HS256',issuer,audience:'truthlens-web',subject:String(user.id),jwtid:jti,expiresIn:'8h'});
   res.cookie('truthlens_session',token,cookieOptions);
   return userPublic(user);
 }
 app.get('/api/health',async(req,res)=>{
   await get('SELECT 1 AS ready');
   const database={status:'ready',type:db.kind};
   if(db.previewVerified)database.previewVerified=true;
   res.json({status:'ok',db:database,ml:{status:'ready',demo:trainedModel.metrics.demo,implementation:'JavaScript'},deployment});
 });
 app.get('/api/auth/me',(req,res)=>res.json({user:req.user?userPublic(req.user):null}));
 app.post('/api/auth/register',authLimit,async(req,res)=>{
   const body=req.body||{};
   const name=str(body.name,70,2),email=emailOf(body.email),password=passwordOf(body.password);
   if(await get('SELECT id FROM users WHERE email=?',email))throw fail('An account already exists for this email.',409);
   const hash=await bcrypt.hash(password,12);
   let user;
   try{user=await get('INSERT INTO users(name,email,password_hash) VALUES(?,?,?) RETURNING *',name,email,hash)}
   catch(error){if(/UNIQUE|CONSTRAINT_UNIQUE/i.test(String(error.code)+' '+String(error.message)))throw fail('An account already exists for this email.',409);throw error;}
   res.status(201).json({user:await login(res,user)});
 });
 app.post('/api/auth/login',authLimit,async(req,res)=>{
   const body=req.body||{};
   const email=emailOf(body.email),password=passwordOf(body.password);
   const user=await get('SELECT * FROM users WHERE email=?',email);
   const dummy='$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';
   const valid=await bcrypt.compare(password,user?.password_hash||dummy);
   if(!user||!valid||!user.active)throw fail('Invalid email or password, or account unavailable.',401);
   if(req.sid)await run('DELETE FROM sessions WHERE id=?',req.sid);
   res.json({user:await login(res,user)});
 });
 app.post('/api/auth/logout',async(req,res)=>{
   if(req.sid)await run('DELETE FROM sessions WHERE id=?',req.sid);
   const {maxAge,...clearOptions}=cookieOptions;
   res.clearCookie('truthlens_session',clearOptions);
   res.json({ok:true});
 });
 app.patch('/api/profile',required,async(req,res)=>{
   const name=str(req.body?.name,70,2);
   const user=await get('UPDATE users SET name=? WHERE id=? RETURNING *',name,req.user.id);
   res.json({user:userPublic(user)});
 });
 app.post('/api/profile/password',required,authLimit,async(req,res)=>{
   const body=req.body||{};
   const current=passwordOf(body.current),password=passwordOf(body.password);
   if(!await bcrypt.compare(current,req.user.password_hash))throw fail('Current password is incorrect.',401);
   const hash=await bcrypt.hash(password,12);
   await batch(['UPDATE users SET password_hash=? WHERE id=?',hash,req.user.id],['DELETE FROM sessions WHERE user_id=?',req.user.id]);
   res.json({user:await login(res,req.user)});
 });
 app.get('/api/model',(req,res)=>res.json({...trainedModel.metrics,deployment}));
 app.post('/api/extract', extractLimit, async (req, res) => {
  if (!deployment.extraction) {
    throw fail('URL extraction is disabled.', 403);
  }

  if (hosted && !req.user) {
    throw fail('Sign in to extract articles.', 401);
  }

  const url = parsePublicUrl(str(req.body?.url, 2048));

  if (hosted && !allowedExtractionHosts.has(url.hostname)) {
    throw fail('This website is not supported. Paste the article text manually.', 403);
  }

  res.json(await extractArticle(url.href));
});
 app.post('/api/analyze',analyzeLimit,async(req,res)=>{
   const body=req.body||{};
   const text=str(body.text,15000,20);
   const title=body.title?str(body.title,180):text.replace(/\s+/g,' ').slice(0,100);
   const source=body.url?parsePublicUrl(str(body.url,2048)).href:null;
   const result=predict(text);
   let id=null;
   if(req.user&&body.save===true){
     const stored=await get('INSERT INTO analyses(user_id,title,text,source_url,label,confidence,details) VALUES(?,?,?,?,?,?,?) RETURNING id',req.user.id,title,text,source,result.label,result.confidence,JSON.stringify(result));
     id=stored.id;
   }
   res.json({id,title,url:source,text,...result});
 });
 const listFor=userId=>all('SELECT id,title,source_url,label,confidence,created_at FROM analyses WHERE user_id=? ORDER BY id DESC LIMIT 500',userId);
 app.get('/api/history',required,async(req,res)=>res.json({items:await listFor(req.user.id)}));
 app.get('/api/history/:id',required,async(req,res)=>{
   const row=await get('SELECT * FROM analyses WHERE id=? AND user_id=?',idOf(req.params.id),req.user.id);
   if(!row)throw fail('Analysis not found.',404);
   res.json({id:row.id,title:row.title,text:row.text,url:row.source_url,created_at:row.created_at,...JSON.parse(row.details)});
 });
 app.delete('/api/history/:id',required,async(req,res)=>{
   // Explicitly clear feedback references even on hosted engines where
   // foreign-key enforcement may be configured differently.
   const id=idOf(req.params.id),u=req.user.id;
   const [,deleted]=await batch(['UPDATE feedback SET analysis_id=NULL WHERE analysis_id IN (SELECT id FROM analyses WHERE id=? AND user_id=?)',id,u],
       ['DELETE FROM analyses WHERE id=? AND user_id=?',id,u]);
   if(!deleted.rowsAffected)throw fail('Analysis not found.',404);
   res.json({ok:true});
 });
 app.get('/api/dashboard',required,async(req,res)=>{
   const counts=await all('SELECT label,COUNT(*) AS count FROM analyses WHERE user_id=? GROUP BY label',req.user.id);
   const daily=await all("SELECT date(created_at) AS date,COUNT(*) AS count FROM analyses WHERE user_id=? AND created_at>=date('now','-6 days') GROUP BY date(created_at) ORDER BY date",req.user.id);
   res.json({counts,daily,recent:(await listFor(req.user.id)).slice(0,5)});
 });
 app.post('/api/feedback',required,async(req,res)=>{
   const body=req.body||{};
   const message=str(body.message,2000,8);
   const id=body.analysis_id==null?null:idOf(body.analysis_id);
   // Single conditional insert preserves ownership even if the analysis is
   // concurrently removed on a different function instance.
   const result=await run('INSERT INTO feedback(user_id,analysis_id,message) SELECT ?,?,? WHERE ? IS NULL OR EXISTS (SELECT 1 FROM analyses WHERE id=? AND user_id=?)',req.user.id,id,message,id,id,req.user.id);
   if(!result.rowsAffected)throw fail('Analysis not found.',404);
   res.status(201).json({ok:true});
 });
 app.get('/api/admin',required,admin,async(req,res)=>{
   const users=await all('SELECT id,name,email,role,active,created_at FROM users ORDER BY id DESC LIMIT 500');
   const feedback=await all('SELECT f.id,f.message,f.status,f.created_at,f.analysis_id,u.name FROM feedback f JOIN users u ON u.id=f.user_id ORDER BY f.id DESC LIMIT 500');
   const counts=await all('SELECT label,COUNT(*) AS count FROM analyses GROUP BY label');
   res.json({users,feedback,counts,userTotal:(await get('SELECT COUNT(*) AS n FROM users')).n,analysisTotal:(await get('SELECT COUNT(*) AS n FROM analyses')).n});
 });
 app.patch('/api/admin/users/:id',required,admin,async(req,res)=>{
   const id=idOf(req.params.id);
   if(typeof req.body?.active!=='boolean')throw fail('Invalid account status.');
   const target=await get('SELECT id,role FROM users WHERE id=?',id);
   if(!target)throw fail('User not found.',404);
   if(target.role==='admin')throw fail('Admin accounts cannot be disabled here.',403);
   if(!req.body.active)await batch(['UPDATE users SET active=0 WHERE id=? AND role=\'user\'',id],["DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE id=? AND role='user' AND active=0)",id]);
   else await run("UPDATE users SET active=1 WHERE id=? AND role='user'",id);
   res.json({ok:true});
 });
 app.patch('/api/admin/feedback/:id',required,admin,async(req,res)=>{
   if(!['open','reviewed'].includes(req.body?.status))throw fail('Invalid feedback status.');
   if(!(await run('UPDATE feedback SET status=? WHERE id=?',req.body.status,idOf(req.params.id))).rowsAffected)throw fail('Feedback not found.',404);
   res.json({ok:true});
 });
 app.use('/api',(req,res)=>res.status(404).json({error:'Route not found.'}));
 if(!hosted){
   app.use(express.static(dist));
   app.get(/.*/,(req,res)=>res.sendFile(path.join(dist,'index.html')));
 }else app.use((req,res)=>res.status(404).json({error:'API route not found.'}));
 app.use((err,req,res,next)=>{
   const status=err.status||err.statusCode||503;
   // Do not log SQL arguments, cookies, database tokens or submitted articles.
   if(status>=500)console.error('API failure:',String(err.code||err.name||'Error').slice(0,100));
   res.set('Cache-Control','no-store');
   res.status(status>=400&&status<600?status:503).json({error:status>=500?'The server or database is temporarily unavailable. Please try again later.':err.message||'Request failed.'});
 });
 return app;
}

export function startLocal(){
 const port=Number(process.env.PORT||4173);
 return createApp({port}).listen(port,'127.0.0.1',()=>console.log('TruthLens AI ready: http://127.0.0.1:'+port));
}
