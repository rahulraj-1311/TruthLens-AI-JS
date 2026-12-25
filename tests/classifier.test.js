import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {demoData,trainModel,createPredictor,saveModel,loadModel} from '../ml-model/classifier.js';
import {parseCSV} from '../ml-model/train.js';
test('JavaScript classifier trains deterministically and saves/reloads JSON',()=>{
  const rows=demoData();
  const options={demo:true,source:'Synthetic test data'};
  const model=trainModel(rows,options);
  assert.equal(model.metrics.train_count+model.metrics.test_count,rows.length);
  assert.equal(model.metrics.test_count,12);
  assert.deepEqual(model,trainModel(rows,options));
  assert.equal(model.metrics.implementation,'Native JavaScript / Node.js');
  for(const v of Object.values(model.metrics.models)){
    assert.ok(v.accuracy>=0&&v.accuracy<=1);
    assert.equal(v.confusion_matrix.flat().reduce((a,b)=>a+b,0),model.metrics.test_count);
  }
  const predict=createPredictor(model);
  const a=predict(rows.find(r=>r.label==='reliable').text),b=predict(rows.find(r=>r.label==='misleading').text);
  assert.ok(a.probabilities.reliable>b.probabilities.reliable);
  assert.equal(a.label,'Likely Reliable');
  assert.equal(b.label,'Potentially Misleading');
  assert.equal(predict('A new discovery was announced today.').label,'Uncertain');
  assert.equal(predict('zzzxq vvvxq bbbxq qzzxq jjjxq kkkxq lllxq mmmxq').label,'Uncertain');
  const dir=mkdtempSync(path.join(tmpdir(),'truthlens-model-'));
  try{const file=path.join(dir,'model.json');saveModel(model,file);const loaded=loadModel(file);assert.deepEqual(createPredictor(loaded)(rows[0].text),a);}
  finally{rmSync(dir,{recursive:true,force:true})}
});
test('CSV supports quoted commas, CRLF, multiline text and escaped quotes',()=>{
  const csv='\uFEFFtext,label\r\n"A headline, with \"\"quotes\"\"\nAnd another line",reliable\r\n';
  assert.deepEqual(parseCSV(csv).rows,[{text:'A headline, with "quotes"\nAnd another line',label:'reliable'}]);
  assert.throws(()=>parseCSV('text,label\n"unclosed'));
  assert.throws(()=>parseCSV('text,label\nwrong,row,extra'));
});
test('training removes duplicate and conflicting labels before test split',()=>{
  const rows=demoData();
  const model=trainModel([...rows,rows[0],{...rows[1],label:'misleading'}],{demo:true});
  assert.equal(model.metrics.class_counts.reliable,23);
  assert.equal(model.metrics.class_counts.misleading,24);
  assert.throws(()=>trainModel(rows.slice(0,3),{demo:true}));
});
