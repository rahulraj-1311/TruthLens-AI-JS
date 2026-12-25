import {createHash} from 'node:crypto';

// Independent Turso dashboard identity. Never infer this from deployment settings.
const expectedHost='truthlens-preview-ethereal-pisces-tql45u.aws-ap-south-1.turso.io';

export function previewHostname(value,{allowBare=false}={}){
  const input=value?.trim().toLowerCase();
  if(!input)return null;
  // Match the entire input, before URL parsing can normalize paths or ports.
  const endpoint=input.replace(/\/$/,'');
  if(endpoint==='libsql://'+expectedHost||endpoint==='https://'+expectedHost||
     (allowBare&&endpoint===expectedHost))return expectedHost;
  return null;
}

export function previewFingerprint(host,token){
  if(host!==expectedHost||!token||/\s/.test(token))throw new Error('Invalid Preview identity.');
  return createHash('sha256').update(host+'\n'+token).digest('hex');
}
