import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
const temp=mkdtempSync(path.join(tmpdir(),'truthlens-test-'));
const env={...process.env,PORT:'4197',TRUTHLENS_DB:path.join(temp,'test.sqlite')};
const base='http://127.0.0.1:'+env.PORT+'/api';
let trace='';
const child=spawn(process.execPath,['scripts/start.js'],{env,stdio:['ignore','pipe','pipe']});
child.stdout.on('data',c=>trace+=c);child.stderr.on('data',c=>trace+=c);
async function call(endpoint,{method='GET',body,cookie,headers={}}={}){
 const res=await fetch(base+endpoint,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
 return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
}
async function wait(){
 for(let i=0;i<60;i++){try{if((await call('/health')).status===200)return;}catch{}await new Promise(r=>setTimeout(r,300))}
 throw new Error('Service failed to start: '+trace);
}
test('TruthLens integration',async t=>{
 try{
  await wait();
  let userCookie,secondCookie,adminCookie,id;
  await t.test('model and real prediction API',async()=>{
    const health=await call('/health');assert.equal(health.status,200);assert.equal(health.data.ml.implementation,'JavaScript');
    const model=await call('/model');assert.equal(model.status,200);assert.ok(model.data.models['Logistic Regression'].accuracy>=0);
    const result=await call('/analyze',{method:'POST',body:{text:'A new discovery was announced today.'}});assert.equal(result.status,200);assert.equal(result.data.label,'Uncertain');assert.equal(result.data.id,null);assert.ok(result.data.confidence>0);
  });
  await t.test('valid registration and protected routes',async()=>{
    assert.equal((await call('/history')).status,401);
    const r=await call('/auth/register',{method:'POST',body:{name:'Test User',email:'user@example.test',password:'SafeTestPassword123'}});assert.equal(r.status,201);assert.equal(r.data.user.role,'user');userCookie=r.cookie;assert.ok(userCookie);
    assert.equal((await call('/auth/me',{cookie:userCookie})).data.user.email,'user@example.test');
    assert.equal((await call('/admin',{cookie:userCookie})).status,403);
  });
  await t.test('save analysis, dashboard, feedback, detail',async()=>{
    const r=await call('/analyze',{method:'POST',cookie:userCookie,body:{title:'Local update',text:'The city council published meeting minutes. Residents can check the budget proposal at the next public meeting.',save:true}});
    assert.equal(r.status,200);assert.ok(r.data.id);id=r.data.id;
    assert.equal((await call('/history',{cookie:userCookie})).data.items.length,1);
    assert.equal((await call('/history/'+id,{cookie:userCookie})).data.title,'Local update');
    const dashboard=await call('/dashboard',{cookie:userCookie});assert.equal(dashboard.data.counts[0].count,1);
    assert.equal((await call('/feedback',{method:'POST',cookie:userCookie,body:{analysis_id:id,message:'Please review this demonstration result.'}})).status,201);
  });
  await t.test('account isolation',async()=>{
    const r=await call('/auth/register',{method:'POST',body:{name:'Other User',email:'other@example.test',password:'OtherTestPassword123'}});assert.equal(r.status,201);secondCookie=r.cookie;
    assert.equal((await call('/history',{cookie:secondCookie})).data.items.length,0);
    assert.equal((await call('/history/'+id,{cookie:secondCookie})).status,404);
    assert.equal((await call('/history/'+id,{method:'DELETE',cookie:secondCookie,body:{}})).status,404);
  });
  await t.test('security validation and extraction restrictions',async()=>{
    assert.equal((await call('/extract',{method:'POST',body:{url:'http://127.0.0.1:5050/health'}})).status,400);
    assert.equal((await call('/extract',{method:'POST',body:{url:'https://127.0.0.1/'}})).status,400);
    assert.equal((await call('/extract',{method:'POST',body:{url:'https://user:password@example.com/'}})).status,400);
    assert.equal((await call('/analyze',{method:'POST',body:{text:'x'}})).status,400);
    assert.equal((await call('/profile',{method:'PATCH',cookie:userCookie,body:{name:'Changed'},headers:{Origin:'https://evil.example'}})).status,403);
  });
  await t.test('admin role, feedback review and disable account',async()=>{
    const p=spawnSync(process.execPath,['backend/admin.js','other@example.test'],{env,encoding:'utf8'});assert.equal(p.status,0,p.stderr);
    const r=await call('/auth/login',{method:'POST',body:{email:'other@example.test',password:'OtherTestPassword123'}});adminCookie=r.cookie;assert.equal(r.data.user.role,'admin');
    const a=await call('/admin',{cookie:adminCookie});assert.equal(a.status,200);assert.equal(a.data.userTotal,2);assert.equal(a.data.analysisTotal,1);
    assert.equal((await call('/admin/feedback/'+a.data.feedback[0].id,{method:'PATCH',cookie:adminCookie,body:{status:'reviewed'}})).status,200);
    const user=a.data.users.find(u=>u.email==='user@example.test');
    assert.equal((await call('/admin/users/'+user.id,{method:'PATCH',cookie:adminCookie,body:{active:false}})).status,200);
    assert.equal((await call('/history',{cookie:userCookie})).status,401);
    assert.equal((await call('/admin/users/'+user.id,{method:'PATCH',cookie:adminCookie,body:{active:true}})).status,200);
  });
  await t.test('password change, deletion and logout',async()=>{
    const login=await call('/auth/login',{method:'POST',body:{email:'user@example.test',password:'SafeTestPassword123'}});userCookie=login.cookie;assert.equal(login.status,200);
    const update=await call('/profile/password',{method:'POST',cookie:userCookie,body:{current:'SafeTestPassword123',password:'NewTestPassword456'}});assert.equal(update.status,200);
    assert.equal((await call('/history',{cookie:userCookie})).status,401);userCookie=update.cookie;
    assert.equal((await call('/history/'+id,{method:'DELETE',cookie:userCookie,body:{}})).status,200);
    assert.equal((await call('/history',{cookie:userCookie})).data.items.length,0);
    assert.equal((await call('/auth/logout',{method:'POST',cookie:userCookie,body:{}})).status,200);
    assert.equal((await call('/history',{cookie:userCookie})).status,401);
  });
 }finally{
  child.kill();
  await Promise.race([once(child,'exit'),new Promise(r=>setTimeout(r,1000))]);
  rmSync(temp,{recursive:true,force:true});
 }
});
