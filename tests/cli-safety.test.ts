import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getJson,run,parseArgs,markdown,terminalLabel} from '../scripts/cli';

test('Markdown strips terminal controls, filename line breaks, handles many fences',()=>{
 const text=markdown({schemaVersion:1,repository:'a/b',commit:'abc',scope:null,rateLimit:null,scan:null,query:null,ranking:'onboarding-heuristic',treeTruncated:false,contentBudgetBytes:10,warning:'untrusted',files:[{path:'file\n\x1b[2J.md',type:'blob',size:3,importanceScore:1,content:('` x ').repeat(150000)+'\x1b[2J',contentStatus:'complete'}]});
 assert.ok(!text.includes('\x1b'));assert.ok(!text.includes('## file\n'));assert.ok(text.includes('## file '));
 assert.equal(terminalLabel('a\nb\tc'),'a b c');
});
test('GitHub JSON is locally size bounded',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async()=>new Response(new Uint8Array(25000001));
 try{await assert.rejects(()=>getJson('/repos/a/b'),/25MBlimit/);}finally{globalThis.fetch=original;}
});
test('all content failures produce failure rather than empty success',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async(url)=>{
  const path=String(url);
  if(path==='https://api.github.com/repos/a/b')return Response.json({private:false,default_branch:'main'});
  if(path.includes('/commits/'))return Response.json({sha:'abc',commit:{tree:{sha:'tree'}}});
  if(path.includes('/git/trees/'))return Response.json({truncated:false,tree:[{path:'README.md',type:'blob',size:100}]});
  return new Response('missing',{status:404});
 };
 try{await assert.rejects(()=>run(parseArgs(['a/b','--content'])),/No selected file content/);}finally{globalThis.fetch=original;}
});
test('valid empty source content is a successful retrieval',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async(url)=>{
  const path=String(url);
  if(path==='https://api.github.com/repos/a/b')return Response.json({private:false,default_branch:'main'});
  if(path.includes('/commits/'))return Response.json({sha:'abc',commit:{tree:{sha:'tree'}}});
  if(path.includes('/git/trees/'))return Response.json({truncated:false,tree:[{path:'README.md',type:'blob',size:0}]});
  return new Response('');
 };
 try{const result=await run(parseArgs(['a/b','--content']));assert.equal(result.files[0].content,'');assert.equal(result.files[0].contentStatus,'complete');}finally{globalThis.fetch=original;}
});
test('Markdown preserves bounded scan diagnostics',()=>{
 const text=markdown({schemaVersion:1,repository:'a/b',commit:'abc',scope:null,rateLimit:null,query:'x',ranking:'bounded-lexical-content',treeTruncated:false,contentBudgetBytes:null,warning:'untrusted',scan:{candidateLimit:80,scanned:1,eligible:20,maxBytesPerFile:32000,failures:[{path:'bad.ts',reason:'HTTP404'}],truncatedFiles:['a.ts'],stoppedForThrottle:false,warning:'Bounded scan can miss files'},files:[]});
 assert.ok(text.includes('1 read / 20 eligible'));assert.ok(text.includes('Fetch failure: bad.ts'));assert.ok(text.includes('Bounded scan can miss files'));
});
