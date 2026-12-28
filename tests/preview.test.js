import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createDatabase} from '../backend/db.js';
import {previewHostname} from '../backend/preview-identity.js';

const host='truthlens-preview-ethereal-pisces-tql45u.aws-ap-south-1.turso.io';
const token='test-only-database-credential';
const settings={
  VERCEL_ENV:'preview',
  TURSO_DATABASE_URL:'libsql://'+host,TURSO_AUTH_TOKEN:token,
  PREVIEW_DATABASE_PIN:createHash('sha256').update(host+'\n'+token).digest('hex')
};

function fixture(t,overrides={},verified=1){
  const original=process.env;
  process.env={...original,...settings,...overrides};
  t.after(()=>{process.env=original;});
  const calls=[];
  const client={
    async execute(stmt){calls.push(stmt.sql??stmt);return {rows:[{verified}]};},
    async batch(){calls.push('write');return [];}
  };
  return {open:()=>createDatabase({hosted:true,client}),calls};
}

test('helper accepts the exact host or URL, while runtime requires a secure URL',()=>{
  assert.equal(previewHostname('  '+host.toUpperCase()+'  ',{allowBare:true}),host);
  assert.equal(previewHostname('libsql://'+host),host);
  assert.equal(previewHostname('https://'+host+'/'),host);
  assert.equal(previewHostname(host),null);
  for(const input of ['http://'+host,host+'.example.org',host+':443',host+'?x',host+'#x',
    'https://user@'+host,'https://'+host+'/../',host.replace('.aws-ap-south-1','')]){
    assert.equal(previewHostname(input,{allowBare:true}),null);
  }
});

const wrongRegion=host.replace('ap-south-1','us-east-1');
const productionFixture='database-by-test-fixture.turso.io';
for(const branch of ['midnight-intelligence','motion-intelligence']){
  const preview=(t,overrides,verified)=>fixture(t,{VERCEL_GIT_COMMIT_REF:branch,...overrides},verified);
  for(const [name,values] of Object.entries({
    'different region even with its own matching pin':{
      TURSO_DATABASE_URL:'libsql://'+wrongRegion,
      PREVIEW_DATABASE_PIN:createHash('sha256').update(wrongRegion+'\n'+token).digest('hex')
    },
    'missing URL':{TURSO_DATABASE_URL:''},
    'missing token':{TURSO_AUTH_TOKEN:''},
    'mismatched pin':{PREVIEW_DATABASE_PIN:'0'.repeat(64)},
    'missing pin':{PREVIEW_DATABASE_PIN:''},
    'different token':{TURSO_AUTH_TOKEN:'unapproved'},
    'different organization':{TURSO_DATABASE_URL:'https://truthlens-preview-other.turso.io'},
    'production hostname even with its own pin':{
      TURSO_DATABASE_URL:'libsql://'+productionFixture,
      PREVIEW_DATABASE_PIN:createHash('sha256').update(productionFixture+'\n'+token).digest('hex')
    },
    'path':{TURSO_DATABASE_URL:'https://'+host+'/db'},
    'unexpected authority':{TURSO_DATABASE_URL:'https://'+host+'@example.org'},
    'missing target':{VERCEL_ENV:'',PREVIEW_DATABASE_PIN:''}
  })){
    test(branch+' Preview rejects '+name+' before any database access',t=>{
      const {open,calls}=preview(t,values);
      assert.throws(open,{message:'Preview database identity unverified.'});
      assert.deepEqual(calls,[]);
    });
  }

  test(branch+' failed Preview probe blocks initialization and rate-limit writes, including retries',async t=>{
    const {open,calls}=preview(t,{},0);
    const db=open();
    await assert.rejects(db.execute('INSERT INTO rate_limits'),/verification failed/);
    await assert.rejects(db.batch([]),/verification failed/);
    assert.equal(db.previewVerified,false);
    assert.deepEqual(calls,['SELECT 1 AS verified','SELECT 1 AS verified']);
  });

  test(branch+' pinned Preview verifies once before concurrent writes',async t=>{
    const {open,calls}=preview(t,{TURSO_DATABASE_URL:'https://'+host+'/'});
    const db=open();
    assert.equal(db.previewVerified,false);
    await Promise.all([db.execute('first'),db.execute('second')]);
    assert.deepEqual(calls,['SELECT 1 AS verified','write','first','second']);
    assert.equal(db.previewVerified,true);
  });
}

test('Preview without branch metadata still requires a pin',t=>{
  const {open,calls}=fixture(t,{VERCEL_GIT_COMMIT_REF:'',PREVIEW_DATABASE_PIN:''});
  assert.throws(open,{message:'Preview database identity unverified.'});
  assert.deepEqual(calls,[]);
});

for(const [target,branch] of [['production','main'],['production','motion-intelligence'],['preview','another-branch']]){
  test(target+' '+branch+' retains existing initialization',async t=>{
    const {open,calls}=fixture(t,{VERCEL_ENV:target,VERCEL_GIT_COMMIT_REF:branch,PREVIEW_DATABASE_PIN:''});
    const db=open();
    await db.ready();
    assert.deepEqual(calls,['write']);
    assert.equal(db.previewVerified,false);
  });
}
