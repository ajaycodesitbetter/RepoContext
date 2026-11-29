import {fileURLToPath} from 'node:url';
import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {rankFiles, pickTopFiles} from '../lib/github/rank-files';
import {rankFiles as originalRank, pickTopFiles as originalTop} from './original-rank-files';
const root=fileURLToPath(new URL('./heldout/',import.meta.url));
const manifest=JSON.parse(readFileSync(root+'labels.json','utf8'));
const results=[];
for (const item of manifest.cases) {
  const prefix=item.repo.replace('/','_');
  const tree=JSON.parse(readFileSync(root+prefix+'-tree.json','utf8'));

  const entries=tree.tree.filter((e:any)=>e.type==='blob'||e.type==='tree').map((e:any)=>({path:e.path,type:e.type,size:e.size??null}));
  const scored=rankFiles(entries);
  const original=originalTop(originalRank(entries),10).map(e=>e.path);
  const revised=pickTopFiles(scored,10).map(e=>e.path);
  const queryAware=pickTopFiles(rankFiles(entries,item.task),10).map(e=>e.path);
  // Same candidate universe for both methods. README-first means a root README
  // (case-insensitive), then remaining files in JavaScript localeCompare order.
  const baseline=scored.filter(e=>e.type==='blob').map(e=>e.path).sort((a,b)=>{
    const first=(p:string)=>!p.includes('/')&&/^readme(?:\.[^/]+)?$/i.test(p)?0:1;
    return first(a)-first(b)||a.localeCompare(b);
  });
  const relevant=new Set(item.relevant);
  for (const path of relevant) if (!entries.some((e:any)=>e.path===path)) throw Error('Missing label '+path);
  const methods={original,revised,queryAware,readme_first:baseline};
  const metrics:Record<string,Record<string,unknown>>={};
  for (const [name,paths] of Object.entries(methods)) {
    metrics[name]={};
    for (const k of [5,10]) {
      const selected=paths.slice(0,k), hits=selected.filter(p=>relevant.has(p));
      metrics[name][k]={hits,precision:hits.length/k,recall:hits.length/relevant.size,selected};
    }
  }

  results.push({...item,commit:tree.sha,treeTruncated:tree.truncated,metrics});
}
const output={protocol:manifest.protocol+" Revised/query-aware results are development-set diagnostics after observing misses; not held-out evaluation.",rankingSourceCommit:'146de25a63478ba171911a318ac55bee5b4f4dad',labelSHA256:createHash('sha256').update(readFileSync(root+'labels.json')).digest('hex'),results};
writeFileSync(root+'results.json',JSON.stringify(output,null,2));
console.log(JSON.stringify(output,null,2));
