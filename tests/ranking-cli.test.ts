import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rankFiles,pickTopFiles,scorePathQuery} from '../lib/github/rank-files';
import {parseArgs,markdown} from '../scripts/cli';
const entry=(path:string)=>({path,type:'blob' as const,size:10});
test('README spelling variants have equal scores and outrank source for onboarding',()=>{
 const files=rankFiles(['README.md','Readme.md','readme.md','src/index.ts'].map(entry));
 assert.equal(files[0].importanceScore,files[1].importanceScore);
 assert.equal(files[1].importanceScore,files[2].importanceScore);
 assert.ok(files[0].importanceScore>files[3].importanceScore);
});
test('optional task path matching boosts exact lexical matches only',()=>{
 assert.ok(scorePathQuery('lib/response.js','blob','response')>0);
 assert.equal(scorePathQuery('lib/response.js','blob','respond'),0);
 assert.equal(scorePathQuery('response','tree','response'),0);
 assert.equal(scorePathQuery('lib/response.js','blob'),0);
 const ranked=rankFiles(['README.md','src/response.ts','src/request.ts'].map(entry),'response');
 assert.ok(ranked[1].importanceScore>ranked[2].importanceScore);
 assert.equal(pickTopFiles(rankFiles([entry('node_modules/response.ts')]),5).length,0);
});
test('CLI parses strict flags, rejects malformed input and bounds',()=>{
 assert.equal(parseArgs(['https://github.com/psf/requests','--top','5','--content']).repo,'psf/requests');
 for(const args of [['owner/repo','--top','0'],['owner/repo','--max-bytes','Infinity'],['owner/repo','--format','html'],['https://evil.example/owner/repo'],['owner/repo','--query'],['owner/repo','--wat'],['owner/repo','--scan']])assert.throws(()=>parseArgs(args));
 assert.ok(parseArgs(['--help']).help);
});
test('Markdown content fences expand beyond embedded backticks',()=>{
 const text=markdown({schemaVersion:1,repository:'a/b',commit:'abc',scope:null,rateLimit:null,scan:null,query:null,ranking:'onboarding-heuristic',treeTruncated:false,contentBudgetBytes:10,warning:'untrusted',files:[{path:'file.md',type:'blob',size:3,importanceScore:1,content:'```',contentStatus:'complete'}]});
 assert.ok(text.includes('````\n```\n````'));
});
