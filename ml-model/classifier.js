// Real, local binary text classification in JavaScript. No model or network API.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const MODEL_FILE = path.join(ROOT, 'artifacts', 'model.json');
const LABELS = ['misleading', 'reliable'];
const sigmoid = z => z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z));
const round = n => Math.round(n * 1000) / 10;
const tokenize = text => text.toLowerCase().match(/[a-z0-9]+/g) || [];
function terms(text) {
  const words = tokenize(text);
  const counts = new Map();
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    counts.set(w, (counts.get(w) || 0) + 1);
    if (i > 0) {
      const bigram = words[i-1] + ' ' + w;
      counts.set(bigram, (counts.get(bigram) || 0) + 1);
    }
  }
  return counts;
}
function random(seed=42) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
function shuffle(array, rng) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i+1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}
function cleanRows(rows) {
  const unique = new Map();
  for (const row of rows) {
    if (typeof row.text !== 'string' || typeof row.label !== 'string') continue;
    const label = row.label.trim().toLowerCase();
    if (!LABELS.includes(label)) throw new Error('Labels must be reliable or misleading.');
    const text = row.text.replace(/\s+/g, ' ').trim().slice(0, 15000);
    if (text.length < 30) continue;
    const key = text.toLowerCase();
    if (unique.has(key)) {
      const previous = unique.get(key);
      if (previous && previous.label !== label) unique.set(key, null);
    } else unique.set(key, {text, label});
  }
  return [...unique.values()].filter(Boolean);
}
function splitRows(rows) {
  const rng = random();
  const train = [], test = [], classCounts = {};
  for (const label of LABELS) {
    const group = shuffle(rows.filter(r => r.label === label), rng);
    classCounts[label] = group.length;
    if (group.length < 10) throw new Error('At least 10 distinct examples of each class are required.');
    const count = Math.max(2, Math.round(group.length * .25));
    test.push(...group.slice(0, count)); train.push(...group.slice(count));
  }
  return {train:shuffle(train,rng), test:shuffle(test,rng), classCounts};
}
function fitVectorizer(rows, demo) {
  const documentFrequency = new Map();
  for (const row of rows) {
    for (const key of terms(row.text).keys()) documentFrequency.set(key,(documentFrequency.get(key)||0)+1);
  }
  const sorted = [...documentFrequency].filter(([,n]) => n >= (demo?1:2))
    .sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0],'en')).slice(0,25000);
  if (!sorted.length) throw new Error('The training texts do not contain enough shared vocabulary.');
  return {vocabulary:sorted.map(x=>x[0]), idf:sorted.map(x=>Math.log((1+rows.length)/(1+x[1]))+1)};
}
function vectorizer(model) {
  const index = new Map(model.vocabulary.map((term,i)=>[term,i]));
  return {index, transform(text) {
    const ids=[], values=[]; let squared=0;
    for (const [term,count] of terms(text)) {
      const id=index.get(term);
      if (id===undefined) continue;
      const v=(1+Math.log(count))*model.idf[id];
      ids.push(id);values.push(v);squared+=v*v;
    }
    const norm=Math.sqrt(squared)||1;
    return {ids:Int32Array.from(ids),values:Float32Array.from(values,v=>v/norm)};
  }};
}
function dot(weights, vector) {
  let value=0;
  for(let i=0;i<vector.ids.length;i++) value+=weights[vector.ids[i]]*vector.values[i];
  return value;
}
// Batch gradient descent on class-balanced cross-entropy with L2 penalty.
// A fixed training schedule is used; the test set is never consulted during optimization.
function fitLogistic(samples, size, demo) {
  const weights=new Float64Array(size);
  let bias=0;
  const posCount=samples.filter(x=>x.y===1).length;
  const classWeight=[samples.length/(2*(samples.length-posCount)),samples.length/(2*posCount)];
  const epochs=demo?320:50, learningRate=demo?3:1.8, lambda=demo?.001:.0005;
  const gradient=new Float64Array(size);
  for(let epoch=0;epoch<epochs;epoch++) {
    gradient.fill(0);let biasGradient=0;
    for(const sample of samples) {
      const err=(sigmoid(bias+dot(weights,sample.x))-sample.y)*classWeight[sample.y];
      biasGradient+=err;
      for(let i=0;i<sample.x.ids.length;i++) gradient[sample.x.ids[i]]+=err*sample.x.values[i];
    }
    const n=samples.length;
    for(let i=0;i<size;i++) weights[i]-=learningRate*(gradient[i]/n+lambda*weights[i]);
    bias-=learningRate*biasGradient/n;
  }
  return {weights:Array.from(weights),bias,epochs,learning_rate:learningRate,l2:lambda};
}
// Multinomial Naive Bayes comparison, fitted only on the same training split.
function fitNaiveBayes(samples,size) {
  const counts=[new Float64Array(size),new Float64Array(size)], totals=[0,0], docs=[0,0], alpha=.4;
  for(const {x,y} of samples) {
    docs[y]++;
    for(let i=0;i<x.ids.length;i++){counts[y][x.ids[i]]+=x.values[i];totals[y]+=x.values[i];}
  }
  return {logWeights:counts.map((c,y)=>Array.from(c,v=>Math.log((v+alpha)/(totals[y]+alpha*size)))),logPrior:docs.map(n=>Math.log(n/samples.length))};
}
function evaluate(samples,predict) {
  const matrix=[[0,0],[0,0]];
  for(const {x,y} of samples) matrix[y][predict(x)>=.5?1:0]++;
  const precision=[],recall=[],f1=[];
  for(let i=0;i<=1;i++){
    const tp=matrix[i][i],fp=matrix[1-i][i],fn=matrix[i][1-i];
    const p=tp+fp?tp/(tp+fp):0,r=tp+fn?tp/(tp+fn):0;
    precision.push(p);recall.push(r);f1.push(p+r?2*p*r/(p+r):0);
  }
  const avg=a=>(a[0]+a[1])/2;
  return {accuracy:(matrix[0][0]+matrix[1][1])/samples.length,precision:avg(precision),recall:avg(recall),f1:avg(f1),confusion_matrix:matrix};
}
export function trainModel(rows,{demo=false,source='User-supplied labeled dataset'}={}) {
  const cleaned=cleanRows(rows);
  const {train,test,classCounts}=splitRows(cleaned);
  const features=fitVectorizer(train,demo);
  const vec=vectorizer(features);
  const toSample=row=>({x:vec.transform(row.text),y:LABELS.indexOf(row.label)});
  const training=train.map(toSample), testing=test.map(toSample);
  const log=fitLogistic(training,features.vocabulary.length,demo);
  const nb=fitNaiveBayes(training,features.vocabulary.length);
  const metrics={
    source,demo,selected_model:'Logistic Regression',implementation:'Native JavaScript / Node.js',train_count:train.length,test_count:test.length,class_counts:classCounts,
    models:{
      'Logistic Regression':evaluate(testing,x=>sigmoid(log.bias+dot(log.weights,x))),
      'Multinomial Naive Bayes':evaluate(testing,x=>sigmoid(nb.logPrior[1]+dot(nb.logWeights[1],x)-nb.logPrior[0]-dot(nb.logWeights[0],x)))
    },
    split:'Stratified 75/25 random holdout after normalized duplicate and conflicting-label removal',
    note:demo?'Synthetic holdout does not measure real-world accuracy.':'Random holdout may overestimate performance because sources, topics and dates can overlap. Evaluate on independent, source-separated data.'
  };
  return {version:1,...features,logistic:log,metrics};
}
export function demoData(){
  const data=JSON.parse(fs.readFileSync(path.join(ROOT,'data','demo.json'),'utf8'));
  return Object.entries(data).flatMap(([label,examples])=>examples.map(text=>({text,label})));
}
export function saveModel(model,file=MODEL_FILE){
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const tmp=file+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify(model));
  fs.renameSync(tmp,file);
}
export function loadModel(file=MODEL_FILE){
  const m=JSON.parse(fs.readFileSync(file,'utf8'));
  if(m.version!==1||!Array.isArray(m.vocabulary)||!Array.isArray(m.idf)||!Array.isArray(m.logistic?.weights)||m.idf.length!==m.vocabulary.length||m.logistic.weights.length!==m.vocabulary.length||!m.metrics?.models||!Number.isFinite(m.logistic.bias))throw new Error('Invalid model file. Stop the app and run npm run train.');
  return m;
}
export function createPredictor(model){
  const vec=vectorizer(model);
  return text=>{
    const words=tokenize(text).filter(w=>/^[a-z]+$/.test(w));
    const coverage=words.filter(w=>vec.index.has(w)).length/Math.max(1,words.length);
    const reliable=sigmoid(model.logistic.bias+dot(model.logistic.weights,vec.transform(text)));
    const confidence=Math.max(reliable,1-reliable);
    const reasons=[];
    if(words.length<8)reasons.push('The input is very short.');
    if(coverage<.35)reasons.push('The vocabulary is substantially different from the training data.');
    if(confidence<.70)reasons.push('The model score is below the 70% decision threshold.');
    const label=reasons.length?'Uncertain':reliable>=.5?'Likely Reliable':'Potentially Misleading';
    if(!reasons.length)reasons.push('The text resembles examples in one of the training categories. This is not evidence that its claims are true or false.');
    return {label,confidence:round(confidence),probabilities:{misleading:round(1-reliable),reliable:round(reliable)},coverage:round(coverage),reasons,demo:model.metrics.demo,model:model.metrics.selected_model,disclaimer:'Language-pattern estimate only. Verify claims with independent sources.'};
  };
}
