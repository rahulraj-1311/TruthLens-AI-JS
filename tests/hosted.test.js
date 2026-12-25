import test from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@libsql/client';
import {createDatabase} from '../backend/db.js';
import {createApp} from '../backend/server.js';
import {restoreApiPath} from '../backend/vercel-routing.js';
import {createServer,request} from 'node:http';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {once} from 'node:events';

const origin='https://truthlens.example.test';
const host='truthlens.example.test';
const secret='unit-test-only-not-a-deployment-secret-'.repeat(2);

test('Vercel rewrite dispatch preserves API path and nested record paths',()=>{
 const rewritten={url:'/api/handler?__tl_route=history%2F12'};
 restoreApiPath(rewritten);
 assert.equal(rewritten.url,'/api/history/12');
 const original={url:'/api/auth/register'};
 restoreApiPath(original);
 assert.equal(original.url,'/api/auth/register');
 const invalid={url:'/api/handler?__tl_route=https%3A%2F%2Fother.example'};
 restoreApiPath(invalid);
 assert.equal(invalid.url,'/api/handler?__tl_route=https%3A%2F%2Fother.example');
});

test('hosted mode: two independent app instances sharing libSQL storage',async t=>{
 // SDK local file transport exercises the same async libSQL SQL contract,
 // without a real cloud account or network. It is NOT a live Turso test.
 const dir=mkdtempSync(path.join(tmpdir(),'truthlens-hosted-'));
 const url=pathToFileURL(path.join(dir,'test.db')).href;
 const clientA=createClient({url,intMode:'number'}),clientB=createClient({url,intMode:'number'});
 const dbA=createDatabase({hosted:true,client:clientA}),dbB=createDatabase({hosted:true,client:clientB});
 await dbA.ready();await dbB.ready();
 const servers=[];
 async function server(db){
   const app=createApp({hosted:true,db,secret,hosts:new Set([host])});
   const server=createServer((req,res)=>{restoreApiPath(req);app(req,res)});
   server.listen(0,'127.0.0.1');await once(server,'listening');servers.push(server);
   return 'http://127.0.0.1:'+server.address().port;
 }
 let cookie,other,id;
 const a=await server(dbA),b=await server(dbB);
 const call=async(base,route,{method='GET',body,cookie,headers={},rewrite=false}={})=>{
   const endpoint=rewrite?'/api/handler?__tl_route='+encodeURIComponent(route.replace(/^\//,'')):'/api'+route;
   const payload=body===undefined?undefined:JSON.stringify(body);
   return await new Promise((resolve,reject)=>{
     const r=request(base+endpoint,{method,headers:{Host:host,'x-vercel-forwarded-for':'198.51.100.10',...(payload!==undefined?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload),Origin:origin}:{}),...(cookie?{Cookie:cookie}:{}),...headers}},res=>{
       const chunks=[];
       res.on('data',c=>chunks.push(c));res.on('end',()=>{try{resolve({status:res.statusCode,data:JSON.parse(Buffer.concat(chunks).toString()),setCookie:res.headers['set-cookie']?.[0],cache:res.headers['cache-control']})}catch(e){reject(e)}});
     });
     r.on('error',reject);r.end(payload);
   });
 };
 try{
   await t.test('health, JSON routing, model scores and explicit database status',async()=>{
     const h=await call(a,'/health',{rewrite:true});
     assert.equal(h.status,200);assert.equal(h.data.db.type,'turso');assert.equal(h.data.ml.status,'ready');assert.equal(h.cache,'no-store');
     const m=await call(b,'/model');assert.equal(m.data.deployment.mode,'hosted');assert.equal(m.data.deployment.extraction,false);
     const guest=await call(a,'/analyze',{method:'POST',body:{text:'A new discovery was announced today.'}});
     assert.equal(guest.status,200);assert.equal(guest.data.label,'Uncertain');assert.equal(guest.data.id,null);
   });
   await t.test('register on A, use secure session on B, reject duplicate',async()=>{
     const body={name:'Cloud User',email:'cloud@example.test',password:'UniqueDemoTest123'};
     const r=await call(a,'/auth/register',{method:'POST',body,rewrite:true});
     assert.equal(r.status,201,JSON.stringify(r.data));assert.equal(r.data.user.role,'user');
     assert.match(r.setCookie,/HttpOnly/i);assert.match(r.setCookie,/Secure/i);assert.match(r.setCookie,/SameSite=Strict/i);
     cookie=r.setCookie.split(';')[0];
     const me=await call(b,'/auth/me',{cookie});assert.equal(me.data.user.email,body.email);
     assert.equal((await call(b,'/auth/register',{method:'POST',body})).status,409);
   });
   await t.test('save on B, read history on A, cross-account checks, feedback',async()=>{
     const r=await call(b,'/analyze',{method:'POST',cookie,body:{title:'City update',text:'The city council published its meeting minutes and budget proposal for public review at the next meeting.',save:true}});
     assert.equal(r.status,200,JSON.stringify(r.data));id=r.data.id;assert.ok(id);
     assert.equal((await call(a,'/history',{cookie})).data.items[0].id,id);
     assert.equal((await call(a,'/dashboard',{cookie})).data.counts[0].count,1);
     const r2=await call(a,'/auth/register',{method:'POST',body:{name:'Other User',email:'other@example.test',password:'UniqueOtherTest123'}});
     other=r2.setCookie.split(';')[0];
     assert.equal((await call(b,'/history/'+id,{cookie:other})).status,404);
     assert.equal((await call(b,'/history/'+id,{method:'DELETE',cookie:other,body:{}})).status,404);
     assert.equal((await call(a,'/feedback',{method:'POST',cookie:other,body:{analysis_id:id,message:'Wrong account test'}})).status,404);
     assert.equal((await call(a,'/feedback',{method:'POST',cookie,body:{analysis_id:id,message:'Review this demo result.'}})).status,201);
     assert.equal((await call(b,'/admin',{cookie})).status,403);
   });
   await t.test('deny unknown host, cross-origin requests and hosted extraction',async()=>{
     assert.equal((await call(a,'/health',{headers:{Host:'attacker.example.test'}})).status,403);
     assert.equal((await call(b,'/profile',{method:'PATCH',cookie,body:{name:'Changed'},headers:{Origin:'https://attacker.example.test'}})).status,403);
     assert.equal((await call(a,'/extract',{method:'POST',body:{url:'https://example.com'}})).status,403);
   });
   await t.test('logout, password change, admin isolation across instances',async()=>{
     const changed=await call(b,'/profile/password',{method:'POST',cookie,body:{current:'UniqueDemoTest123',password:'ChangedDemoPassword123'}});
     assert.equal(changed.status,200);assert.equal((await call(a,'/history',{cookie})).status,401);
     cookie=changed.setCookie.split(';')[0];
     await dbA.execute("UPDATE users SET role='admin' WHERE email=?",['other@example.test']);
     const admin=await call(b,'/admin',{cookie:other});assert.equal(admin.status,200);
     assert.equal(admin.data.analysisTotal,1);
     const disabled=await call(b,'/admin/users/'+admin.data.users.find(u=>u.email==='cloud@example.test').id,{method:'PATCH',cookie:other,body:{active:false}});
     assert.equal(disabled.status,200);assert.equal((await call(a,'/history',{cookie})).status,401);
     assert.equal((await call(a,'/auth/logout',{method:'POST',cookie:other,body:{}})).status,200);
     assert.equal((await call(b,'/admin',{cookie:other})).status,401);
   });
   await t.test('shared rate counter limits login across instances',async()=>{
     // Separate simulated Vercel IP: 12 allowed auth requests, 13th refused.
     const headers={'x-vercel-forwarded-for':'198.51.100.77'};
     for(let i=0;i<12;i++){
       const r=await call(i%2?a:b,'/auth/login',{method:'POST',body:{email:'not valid',password:'somepassword123'},headers});
       assert.equal(r.status,400);
     }
     const denied=await call(a,'/auth/login',{method:'POST',body:{email:'not valid',password:'somepassword123'},headers});
     assert.equal(denied.status,429);
   });
 }finally{
   await Promise.all(servers.map(s=>new Promise(resolve=>s.close(resolve))));
   dbA.close();
dbB.close();

try {
    rmSync(dir, {
        recursive: true,
        force: true,
        maxRetries: 8,
        retryDelay: 200
    });
} catch (error) {
    if (process.platform === 'win32' &&
        ['EPERM', 'EBUSY', 'EACCES'].includes(error.code)) {
        console.warn('Windows temporary database cleanup deferred.');
    } else {
        throw error;
    }
}
 }
});
