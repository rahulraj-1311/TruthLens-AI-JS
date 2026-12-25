import express from 'express';
import helmet from 'helmet';
import {rateLimit} from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {db,userPublic} from './db.js';
import {extractArticle,parsePublicUrl} from './extract.js';
import {loadModel,createPredictor} from '../ml-model/classifier.js';

const PORT=Number(process.env.PORT||4173);
const secret=process.env.JWT_SECRET;
if(!secret){console.error('Start using npm start.');process.exit(1)}
const trainedModel=loadModel();
const predict=createPredictor(trainedModel);
const app=express();
app.disable('x-powered-by');
const dist=fileURLToPath(new URL('../frontend/dist',import.meta.url));
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'","data:"],connectSrc:["'self'"],upgradeInsecureRequests:null}}}));
app.use(express.json({limit:'128kb'}),cookieParser());
app.use('/api',(req,res,next)=>{
  res.set('Cache-Control','no-store');
  // Loopback only, including the Host header to reduce DNS-rebinding risk.
  if(!['localhost:'+PORT,'127.0.0.1:'+PORT,'[::1]:'+PORT].includes(req.headers.host))return res.status(403).json({error:'Use the local app address shown in the terminal.'});
  if(!['GET','HEAD','OPTIONS'].includes(req.method)){
    const origin=req.headers.origin;
    if(origin&&origin!=='http://'+req.headers.host)return res.status(403).json({error:'Cross-origin request blocked.'});
    if(req.headers['sec-fetch-site']==='cross-site')return res.status(403).json({error:'Cross-site request blocked.'});
    if(!req.is('application/json'))return res.status(415).json({error:'Use application/json.'});
  }
  next();
});
const limit=(max,windowMs=60_000)=>rateLimit({windowMs,limit:max,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many requests. Please wait and try again.'}});
app.use('/api',limit(180));
const authLimit=limit(12,10*60_000);
const analyzeLimit=limit(30);
const extractLimit=limit(8);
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
const cookieOptions={httpOnly:true,sameSite:'strict',secure:false,path:'/',maxAge:8*60*60*1000};
function authenticate(req,res,next){
  try{
    const raw=req.cookies.truthlens_session;if(!raw)return next();
    const p=jwt.verify(raw,secret,{algorithms:['HS256'],issuer:'truthlens-local',audience:'truthlens-web'});
    const session=db.prepare('SELECT user_id FROM sessions WHERE id=? AND expires_at>?').get(p.jti,Date.now());
    if(session&&String(session.user_id)===p.sub){
      const user=db.prepare('SELECT * FROM users WHERE id=? AND active=1').get(session.user_id);
      if(user){req.user=user;req.sid=p.jti;}
    }
  }catch{}
  next();
}
app.use('/api',authenticate);
const required=(req,res,next)=>req.user?next():res.status(401).json({error:'Sign in to continue.'});
const admin=(req,res,next)=>req.user?.role==='admin'?next():res.status(403).json({error:'Admin access is required.'});
function login(res,user){
  const jti=randomUUID();
  db.prepare('DELETE FROM sessions WHERE expires_at<?').run(Date.now());
  db.prepare('INSERT INTO sessions(id,user_id,expires_at) VALUES(?,?,?)').run(jti,user.id,Date.now()+cookieOptions.maxAge);
  const token=jwt.sign({},secret,{algorithm:'HS256',issuer:'truthlens-local',audience:'truthlens-web',subject:String(user.id),jwtid:jti,expiresIn:'8h'});
  res.cookie('truthlens_session',token,cookieOptions);
  return userPublic(user);
}
app.get('/api/health',(req,res)=>res.json({status:'ok',ml:{status:'ready',demo:trainedModel.metrics.demo,implementation:'JavaScript'}}));
app.get('/api/auth/me',(req,res)=>res.json({user:req.user?userPublic(req.user):null}));
app.post('/api/auth/register',authLimit,async(req,res)=>{
  const name=str(req.body.name,70,2),email=emailOf(req.body.email),password=passwordOf(req.body.password);
  if(db.prepare('SELECT id FROM users WHERE email=?').get(email))throw fail('An account already exists for this email.',409);
  const hash=await bcrypt.hash(password,12);
  let info;
  try{info=db.prepare('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)').run(name,email,hash)}catch(error){if(String(error.message).includes('UNIQUE'))throw fail('An account already exists for this email.',409);throw error;}
  res.status(201).json({user:login(res,db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid))});
});
app.post('/api/auth/login',authLimit,async(req,res)=>{
  const email=emailOf(req.body.email),password=passwordOf(req.body.password);
  const user=db.prepare('SELECT * FROM users WHERE email=?').get(email);
  // Perform bcrypt comparison even when the email is unknown.
  const dummy='$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';
  const valid=await bcrypt.compare(password,user?.password_hash||dummy);
  if(!user||!valid||!user.active)throw fail('Invalid email or password, or account unavailable.',401);
  if(req.sid)db.prepare('DELETE FROM sessions WHERE id=?').run(req.sid);
  res.json({user:login(res,user)});
});
app.post('/api/auth/logout',(req,res)=>{
  if(req.sid)db.prepare('DELETE FROM sessions WHERE id=?').run(req.sid);
  res.clearCookie('truthlens_session',{httpOnly:true,sameSite:'strict',path:'/'});
  res.json({ok:true});
});
app.patch('/api/profile',required,(req,res)=>{
  const name=str(req.body.name,70,2);
  db.prepare('UPDATE users SET name=? WHERE id=?').run(name,req.user.id);
  res.json({user:userPublic(db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id))});
});
app.post('/api/profile/password',required,authLimit,async(req,res)=>{
  const current=str(req.body.current,72),password=passwordOf(req.body.password);
  if(!await bcrypt.compare(current,req.user.password_hash))throw fail('Current password is incorrect.',401);
  const hash=await bcrypt.hash(password,12);
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hash,req.user.id);
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(req.user.id);
  res.json({user:login(res,db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id))});
});
app.get('/api/model',(req,res)=>res.json(trainedModel.metrics));
app.post('/api/extract',extractLimit,async(req,res)=>res.json(await extractArticle(str(req.body.url,2048))));
app.post('/api/analyze',analyzeLimit,async(req,res)=>{
  const text=str(req.body.text,15000,20);
  const title=req.body.title?str(req.body.title,180):text.replace(/\s+/g,' ').slice(0,100);
  const source=req.body.url?parsePublicUrl(str(req.body.url,2048)).href:null;
  const result=predict(text);
  let id=null;
  if(req.user&&req.body.save===true){
    const stored=db.prepare('INSERT INTO analyses(user_id,title,text,source_url,label,confidence,details) VALUES(?,?,?,?,?,?,?)').run(req.user.id,title,text,source,result.label,result.confidence,JSON.stringify(result));
    id=Number(stored.lastInsertRowid);
  }
  res.json({id,title,url:source,text,...result});
});
const listFor=userId=>db.prepare('SELECT id,title,source_url,label,confidence,created_at FROM analyses WHERE user_id=? ORDER BY id DESC LIMIT 500').all(userId);
app.get('/api/history',required,(req,res)=>res.json({items:listFor(req.user.id)}));
app.get('/api/history/:id',required,(req,res)=>{
  const row=db.prepare('SELECT * FROM analyses WHERE id=? AND user_id=?').get(idOf(req.params.id),req.user.id);
  if(!row)throw fail('Analysis not found.',404);
  res.json({id:row.id,title:row.title,text:row.text,url:row.source_url,created_at:row.created_at,...JSON.parse(row.details)});
});
app.delete('/api/history/:id',required,(req,res)=>{
  if(!db.prepare('DELETE FROM analyses WHERE id=? AND user_id=?').run(idOf(req.params.id),req.user.id).changes)throw fail('Analysis not found.',404);
  res.json({ok:true});
});
app.get('/api/dashboard',required,(req,res)=>{
  const counts=db.prepare('SELECT label,COUNT(*) AS count FROM analyses WHERE user_id=? GROUP BY label').all(req.user.id);
  const daily=db.prepare("SELECT date(created_at) AS date,COUNT(*) AS count FROM analyses WHERE user_id=? AND created_at>=date('now','-6 days') GROUP BY date(created_at) ORDER BY date").all(req.user.id);
  res.json({counts,daily,recent:listFor(req.user.id).slice(0,5)});
});
app.post('/api/feedback',required,(req,res)=>{
  const message=str(req.body.message,2000,8);
  const id=req.body.analysis_id==null?null:idOf(req.body.analysis_id);
  if(id&&!db.prepare('SELECT id FROM analyses WHERE id=? AND user_id=?').get(id,req.user.id))throw fail('Analysis not found.',404);
  db.prepare('INSERT INTO feedback(user_id,analysis_id,message) VALUES(?,?,?)').run(req.user.id,id,message);
  res.status(201).json({ok:true});
});
app.get('/api/admin',required,admin,(req,res)=>{
  const users=db.prepare('SELECT id,name,email,role,active,created_at FROM users ORDER BY id DESC LIMIT 500').all();
  const feedback=db.prepare('SELECT f.id,f.message,f.status,f.created_at,f.analysis_id,u.name FROM feedback f JOIN users u ON u.id=f.user_id ORDER BY f.id DESC LIMIT 500').all();
  const counts=db.prepare('SELECT label,COUNT(*) AS count FROM analyses GROUP BY label').all();
  res.json({users,feedback,counts,userTotal:db.prepare('SELECT COUNT(*) AS n FROM users').get().n,analysisTotal:db.prepare('SELECT COUNT(*) AS n FROM analyses').get().n});
});
app.patch('/api/admin/users/:id',required,admin,(req,res)=>{
  const id=idOf(req.params.id);
  if(typeof req.body.active!=='boolean')throw fail('Invalid account status.');
  const target=db.prepare('SELECT id,role FROM users WHERE id=?').get(id);
  if(!target)throw fail('User not found.',404);
  if(target.role==='admin')throw fail('Admin accounts cannot be disabled here.',403);
  db.prepare('UPDATE users SET active=? WHERE id=?').run(req.body.active?1:0,id);
  if(!req.body.active)db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);
  res.json({ok:true});
});
app.patch('/api/admin/feedback/:id',required,admin,(req,res)=>{
  if(!['open','reviewed'].includes(req.body.status))throw fail('Invalid feedback status.');
  if(!db.prepare('UPDATE feedback SET status=? WHERE id=?').run(req.body.status,idOf(req.params.id)).changes)throw fail('Feedback not found.',404);
  res.json({ok:true});
});
app.use('/api',(req,res)=>res.status(404).json({error:'Route not found.'}));
app.use(express.static(dist));
app.get(/.*/,(req,res)=>res.sendFile(path.join(dist,'index.html')));
app.use((err,req,res,next)=>{
  const status=err.status||err.statusCode||500;
  if(status>=500)console.error(err);
  res.status(status).json({error:status>=500?'An internal service error occurred. Check the terminal.':err.message||'Request failed.'});
});
app.listen(PORT,'127.0.0.1',()=>console.log('TruthLens AI ready: http://127.0.0.1:'+PORT));
