import {test} from 'node:test';
import assert from 'node:assert/strict';
import {words,scanCandidates,rerankContent} from '../scripts/content-ranking';
const e=(path:string)=>({path,type:'blob' as const,size:12,importanceScore:7});
test('lexical scan splits camel case and normalises simple plurals',()=>{
 assert.deepEqual(words('BasicAuth tests'),['basic','auth','test']);
});
test('content retrieval is task-dependent, not tied to fixture filenames',()=>{
 const files=[e('src/a.py'),e('src/b.py'),e('README.md')];
 const docs=new Map([['src/a.py','def redirect_auth(): authorization redirect'],['src/b.py','def config_load(): environment config']]);
 const a=rerankContent(files,'authorization redirect',docs),b=rerankContent(files,'environment config',docs);
 assert.ok(a[0].importanceScore>a[1].importanceScore);
 assert.ok(b[1].importanceScore>b[0].importanceScore);
 assert.equal(a[2].importanceScore,0);
});
test('bounded candidate shortlist excludes fixture/doc/binary files',()=>{
 const list=[e('src/main.ts'),e('docs/a.py'),e('test/fixtures/a.py'),e('test/a.py'),e('image.png')];
 assert.deepEqual(scanCandidates(list).map(e=>e.path),['src/main.ts','test/a.py']);
 assert.equal(scanCandidates(list,1).length,1);
});
