// URL extraction intentionally supports public HTTPS hostnames only. No redirects,
// IP literals, alternate ports, credentials, private DNS answers or proxy support.
import dns from 'node:dns/promises';
import https from 'node:https';
import ipaddr from 'ipaddr.js';
import {parse} from 'parse5';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export function parsePublicUrl(raw){
  let u;
  try{u=new URL(raw)}catch{throw fail('Enter a valid HTTPS article URL.')}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname.endsWith('.')||u.hostname.length>253||!u.hostname.includes('.')||ipaddr.isValid(u.hostname)||u.hostname.includes(':')||/\.(local|internal|localhost|test|invalid|onion)$/i.test(u.hostname))throw fail('Only public HTTPS hostnames on port 443 are allowed.');
  u.hash='';
  if(u.href.length>2048)throw fail('URL is too long.');
  return u;
}
export async function extractArticle(raw){
  const u=parsePublicUrl(raw);
  let answers;
  let timer;
  try{
    answers=await Promise.race([dns.lookup(u.hostname,{all:true}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('DNS timeout')),4000)})]);
  }catch{throw fail('Could not resolve the public hostname.',422)}finally{clearTimeout(timer)}
  // Reject the whole set if any answer is non-public. Pin a publicly routable IPv4 address.
  if(!answers.length||answers.some(a=>ipaddr.process(a.address).range()!=='unicast'))throw fail('Private, reserved or local network addresses are not allowed.');
  const address=answers.find(a=>a.family===4)?.address;
  if(!address)throw fail('This extractor currently requires an IPv4-reachable HTTPS site.',422);
  const html=await new Promise((resolve,reject)=>{
    let total=0,chunks=[];
    const req=https.request(u,{method:'GET',family:4,agent:false,headers:{'User-Agent':'TruthLensAI-LocalResearch/1.0','Accept':'text/html, text/plain','Accept-Encoding':'identity'},lookup:(_host,opts,cb)=>opts.all?cb(null,[{address,family:4}]):cb(null,address,4)},res=>{
      if(res.statusCode!==200){res.resume();reject(fail('The site did not return a public article (redirects and access restrictions are not followed). Paste text manually.',422));return}
      const type=String(res.headers['content-type']||'').toLowerCase();
      if(!type.includes('text/html')&&!type.includes('text/plain')||res.headers['content-encoding']&&!/^identity$/i.test(res.headers['content-encoding'])){res.resume();reject(fail('The site returned an unsupported format. Paste text manually.',422));return}
      res.on('data',chunk=>{
        total+=chunk.length;
        if(total>1024*1024){req.destroy(fail('Article response exceeds the 1 MB limit.',422));return}
        chunks.push(chunk);
      });
      res.on('end',()=>resolve({body:Buffer.concat(chunks).toString('utf8'),type}));
      res.on('error',()=>reject(fail('Article download failed. Paste the article manually.',422)));
    });
    const deadline=setTimeout(()=>req.destroy(fail('Article request timed out. Paste the text manually.',422)),7000);
    req.on('close',()=>clearTimeout(deadline));
    req.on('error',err=>reject(err.status?err:fail('Could not retrieve this article. Paste the text manually.',422)));
    req.end();
  });
  let title=u.hostname,text;
  if(html.type.includes('text/plain'))text=html.body;
  else({title,text}=extractTextFromHtml(html.body,title));
  text=text.trim().slice(0,15000);
  if(text.length<100)throw fail('Not enough article text could be extracted. Paste the text manually.',422);
  return {title,text,url:u.href};
}


// Parse without executing scripts or loading remote resources. Iterative tree
// traversal avoids recursive text extraction on deeply nested HTML.
export function extractTextFromHtml(html,fallbackTitle='Article'){
 const root=parse(html),ignored=new Set(['script','style','nav','footer','header','aside','form','noscript','iframe','template']);
 const stack=[{node:root,inArticle:false}];
 const paragraphs=[],preferred=[];
 let og='',heading='',title='',visited=0;
 const textOf=node=>{
   let out='',nodes=[node],count=0;
   while(nodes.length&&out.length<15000&&count++<50000){
     const n=nodes.pop();
     if(ignored.has(n.tagName))continue;
     if(n.nodeName==='#text'){out+=n.value+' ';continue;}
     const children=n.childNodes||[];
     for(let i=children.length-1;i>=0;i--)nodes.push(children[i]);
   }
   return out.replace(/\s+/g,' ').trim();
 };
 while(stack.length&&visited++<150000){
   const {node,inArticle}=stack.pop();
   const tag=node.tagName;
   if(ignored.has(tag))continue;
   if(tag==='meta'&&!og){
     const attrs=Object.fromEntries((node.attrs||[]).map(a=>[a.name,a.value]));
     if(attrs.property?.toLowerCase()==='og:title')og=attrs.content||'';
   }
   if(tag==='h1'&&!heading)heading=textOf(node);
   if(tag==='title'&&!title)title=textOf(node);
   if(tag==='p'){
     const content=textOf(node);
     if(content.length>=40){
       if(paragraphs.length<500)paragraphs.push(content);
       if(inArticle&&preferred.length<500)preferred.push(content);
     }
     continue;
   }
   const children=node.childNodes||[],inside=inArticle||tag==='main'||tag==='article';
   for(let i=children.length-1;i>=0;i--)stack.push({node:children[i],inArticle:inside});
 }
 return {title:(og||heading||title||fallbackTitle).trim().slice(0,180),text:(preferred.length?preferred:paragraphs).join('\n\n').slice(0,15000)};
}
