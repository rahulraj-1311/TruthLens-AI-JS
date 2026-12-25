import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {trainModel,demoData,saveModel} from './classifier.js';
// Small dependency-free CSV parser: supports BOM, quoted commas, escaped quotes,
// CRLF, and newlines inside quoted fields.
export function parseCSV(text){
  text=text.replace(/^\uFEFF/,'');
  const rows=[];let row=[],field='',quoted=false,closed=false;
  const pushField=()=>{row.push(field);field='';closed=false;};
  const pushRow=()=>{pushField();if(row.some(v=>v.length))rows.push(row);row=[];};
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}
      else field+=c;
    }else if(c===','){pushField();}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();}
    else if(c==='"'&&!field&&!closed){quoted=true;}
    else if(closed)throw new Error('Invalid CSV: unexpected text after a quoted field.');
    else if(c==='"')throw new Error('Invalid CSV: unescaped quote.');
    else field+=c;
  }
  if(quoted)throw new Error('Invalid CSV: an unterminated quote.');
  if(field||row.length||closed)pushRow();
  if(!rows.length)throw new Error('Empty CSV.');
  const headers=rows.shift().map(v=>v.trim().toLowerCase());
  if(new Set(headers).size!==headers.length)throw new Error('CSV contains duplicate column names.');
  return {headers,rows:rows.map((row,i)=>{
    if(row.length!==headers.length)throw new Error('CSV row '+(i+2)+' does not match the header.');
    return Object.fromEntries(headers.map((k,j)=>[k,row[j]]));
  })};
}
function loadCSV(file,required){
  if(fs.statSync(file).size>200*1024*1024)throw new Error('CSV exceeds the 200 MB local training limit. Use a smaller sample.');
  const {headers,rows}=parseCSV(fs.readFileSync(file,'utf8'));
  if(required.some(k=>!headers.includes(k)))throw new Error(file+' must contain columns: '+required.join(', '));
  return rows;
}
function run(){
  const args=process.argv.slice(2);
  let rows,source,demo=false;
  if(args.length===0){rows=demoData();source='Bundled synthetic demonstration data';demo=true;}
  else if(args.length===2&&args[0]==='--csv'){
    rows=loadCSV(args[1],['text','label']);
    source='User-supplied labeled CSV';
  } else if(args.length===2&&args[0]==='--dataset-dir'){
    rows=[['Fake.csv','misleading'],['True.csv','reliable']].flatMap(([file,label])=>
      loadCSV(path.join(args[1],file),['text']).map(r=>({text:(r.title||'')+' '+r.text,label})));
    source='User-supplied Fake/True dataset';
  }else throw new Error('Usage: npm run train [-- --csv file.csv | --dataset-dir folder]');
  if(rows.length>60000)throw new Error('Local training supports at most 60,000 input rows. Use a smaller sample.');
  console.log('Training local JavaScript models…');
  const model=trainModel(rows,{source,demo});
  saveModel(model);
  console.log(JSON.stringify(model.metrics,null,2));
  console.log('Model saved. Restart the app to load it.');
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(fileURLToPath(import.meta.url))){
  try{run()}catch(e){console.error(e.message);process.exitCode=1;}
}
