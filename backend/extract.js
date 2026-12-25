// URL extraction intentionally supports public HTTPS hostnames only. No redirects,
// IP literals, alternate ports, credentials, private DNS answers or proxy support.
import dns from 'node:dns/promises';
import https from 'node:https';
import ipaddr from 'ipaddr.js';
import * as cheerio from 'cheerio';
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
  else{
    const $=cheerio.load(html.body);
    title=($('meta[property="og:title"]').attr('content')||$('h1').first().text()||$('title').first().text()||title).trim().slice(0,180);
    $('script,style,nav,footer,header,aside,form,noscript,iframe').remove();
    const candidates=$('article p, main p');
    const nodes=candidates.length?candidates:$('p');
    text=nodes.map((i,el)=>$(el).text().replace(/\s+/g,' ').trim()).get().filter(p=>p.length>=40).join('\n\n');
  }
  text=text.trim().slice(0,15000);
  if(text.length<100)throw fail('Not enough article text could be extracted. Paste the text manually.',422);
  return {title,text,url:u.href};
}
