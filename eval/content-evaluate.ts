import {fileURLToPath} from 'node:url';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {rankFiles,pickTopFiles} from '../lib/github/rank-files';
import {scanContent} from '../scripts/content-ranking';
const base=fileURLToPath(new URL('.',import.meta.url));
if(!process.argv.includes('--network'))throw Error('This evaluation fetches up to80raw source files per repository. Add --network to opt in.');
for(const folder of ['', 'heldout/', 'fresh/']){
 const root=base+folder;const labels=JSON.parse(readFileSync(root+'labels.json','utf8'));const results=[];
 for(const item of labels.cases){const tree=JSON.parse(readFileSync(root+item.repo.replace('/','_')+'-tree.json','utf8'));const nodes=tree.tree.filter((e:any)=>['blob','tree'].includes(e.type)).map((e:any)=>({path:e.path,type:e.type,size:e.size??null}));const start=performance.now();const result=await scanContent(item.repo,tree.sha,rankFiles(nodes,item.task),item.task);const top=pickTopFiles(result.ranked,10).map(e=>e.path);const hits=top.filter(p=>item.relevant.includes(p));const row={...item,commit:tree.sha,seconds:(performance.now()-start)/1000,top10:top,hits,recallAt10:hits.length/item.relevant.length,scan:result.diagnostics};console.log(JSON.stringify(row));results.push(row);}
 writeFileSync(root+'content-scan-results.json',JSON.stringify({warning:'Same known development examples and previously inspected validation examples, not fresh held-out proof. No weights tuned per task.',results},null,2));
}
