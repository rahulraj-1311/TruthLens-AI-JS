import test from 'node:test';
import assert from 'node:assert/strict';
import {extractTextFromHtml} from '../backend/extract.js';
test('HTML extraction retains article paragraphs and strips script/navigation content',()=>{
 const result=extractTextFromHtml('<html><head><meta property="og:title" content="Independent article"><title>Fallback</title></head><body><nav><p>Navigation content should not appear in the final article text at all.</p></nav><main><p>The city council published its full meeting minutes for the public to review this morning.</p><p>Residents may attend the next public hearing and review the proposal with the attached documents.</p><script>alert("never executed")</script></main></body></html>');
 assert.equal(result.title,'Independent article');assert.match(result.text,/city council/);assert.match(result.text,/Residents/);assert.doesNotMatch(result.text,/Navigation|alert/);
});
