import {test} from 'node:test';
import assert from 'node:assert/strict';
import {children,clean} from '../scripts/tui';
import {parseArgs} from '../scripts/cli';
const entry=(path:string,type:'tree'|'blob'='blob',importanceScore=1)=>({path,type,size:10,importanceScore});
test('TUI child navigation excludes grandchildren, filter is literal',()=>{
 const list=[entry('src','tree'),entry('src/index.ts'),entry('src/nested','tree'),entry('src/nested/a.ts'),entry('README.md')];
 assert.deepEqual(children(list,'src','').map(e=>e.path),['src/nested','src/index.ts']);
 assert.deepEqual(children(list,'','readme').map(e=>e.path),['README.md']);
 assert.deepEqual(children(list,'','['),[]);
});
test('TUI strips terminal escape controls and bidi overrides from external data',()=>{
 const safe=clean('hello\x1b[2J\x9b31m\u202eworld\x07');
 assert.ok(!/[\x00-\x1f\x7f-\x9f\u202a-\u202e]/.test(safe));
});
test('CLI directory scope rejects traversal and absolute paths',()=>{
 for(const path of ['/kernel','../kernel','kernel/../fs','kernel//fs'])assert.throws(()=>parseArgs(['torvalds/linux','--path',path]));
 assert.equal(parseArgs(['torvalds/linux','--path','kernel/bpf']).path,'kernel/bpf');
});
