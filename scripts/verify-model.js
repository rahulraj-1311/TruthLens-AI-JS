import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

// Update only when a replacement model has been evaluated and approved.
const approved = '5a002c7a734c4a954551a56f0e920a90831023e0ca489922beb59d431758f919';
const file = new URL('../ml-model/artifacts/model.json', import.meta.url);
const digest = createHash('sha256').update(readFileSync(file)).digest('hex');
if (digest !== approved) {
  throw new Error('Unexpected model checksum. Restore the approved artifact before building.');
}
console.log('Approved model SHA-256 verified.');
