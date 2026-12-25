import {existsSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {MODEL_FILE,demoData,trainModel,saveModel} from '../ml-model/classifier.js';
if(!existsSync(MODEL_FILE)){
  console.log('Training the JavaScript demonstration model for the first run…');
  const model=trainModel(demoData(),{demo:true,source:'Bundled synthetic demonstration data'});
  saveModel(model);
  console.log('Demo model ready. No Python or external AI API is required.');
}
process.env.JWT_SECRET ||= randomBytes(48).toString('hex');
const {startLocal}=await import('../backend/server.js');
startLocal();
