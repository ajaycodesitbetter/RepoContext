/** Transparent bounded lexical content reranking. Not semantic search. */
export type Candidate={path:string;size:number|null;type:'blob'|'tree';importanceScore:number};
const STOP=new Set(['the','and','for','with','from','that','this','where','what','how','find','locate','implementation','behaviour','runtime','controlling','whether','its','when','are','can','does']);
export function words(text:string):string[]{return text.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(t=>t.length>=3&&!STOP.has(t)).map(t=>t.length>4&&t.endsWith('s')?t.slice(0,-1):t);}
export function scanCandidates(entries:Candidate[],limit=80):Candidate[]{
 return entries.filter(e=>e.type==='blob'&&/\.(ts|tsx|js|jsx|py|go|rs|java|c|cpp|h|rb|cs|kt|swift)$/i.test(e.path)&&!/(^|\/)(docs?|examples?|fixtures?|__fixtures__|dist|build|vendor|node_modules)(\/|$)/i.test(e.path)).sort((a,b)=>b.importanceScore-a.importanceScore||a.path.localeCompare(b.path)).slice(0,limit);
}
export function rerankContent(entries:Candidate[],query:string,documents:Map<string,string>):Candidate[]{
 const terms=[...new Set(words(query))];
 const tokenised=new Map([...documents].map(([path,text])=>[path,words(path+' '+text)]));
 const n=tokenised.size;
 const df=new Map(terms.map(t=>[t,[...tokenised.values()].filter(tokens=>tokens.includes(t)).length]));
 const average=[...tokenised.values()].reduce((s,t)=>s+t.length,0)/Math.max(1,n);
 return entries.map(e=>{
  const tokens=tokenised.get(e.path);if(!tokens)return {...e,importanceScore:0};
  let score=0;
  for(const term of terms){const tf=tokens.filter(t=>t===term).length;if(!tf)continue;const idf=Math.log(1+(n-(df.get(term)??0)+.5)/((df.get(term)??0)+.5));score+=idf*(tf*2.2)/(tf+1.2*(.25+.75*tokens.length/Math.max(1,average)));}
  return {...e,importanceScore:Math.round(score*100)};
 });
}
export async function scanContent(repo:string,sha:string,entries:Candidate[],query:string,limit=80){
 const candidates=scanCandidates(entries,limit),documents=new Map<string,string>();
 const failures:{path:string;reason:string}[]=[];const truncatedFiles:string[]=[];let next=0;let stoppedForThrottle=false;
 const worker=async()=>{while(next<candidates.length&&!stoppedForThrottle){const item=candidates[next++];try{
  const response=await fetch('https://raw.githubusercontent.com/'+repo+'/'+sha+'/'+item.path.split('/').map(encodeURIComponent).join('/'),{signal:AbortSignal.timeout(15000)});
  if(!response.ok){if(response.status===429||response.status===403)stoppedForThrottle=true;throw Error('HTTP '+response.status);}
  const reader=response.body!.getReader();const chunks:Uint8Array[]=[];let size=0;
  while(size<32000){const part=await reader.read();if(part.done)break;const cut=part.value.subarray(0,32000-size);chunks.push(cut);size+=cut.length;}if(size===32000)truncatedFiles.push(item.path);await reader.cancel();
  const buffer=Buffer.concat(chunks);if(buffer.includes(0))throw Error('binary');documents.set(item.path,new TextDecoder().decode(buffer,{stream:true}));
 }catch(error){failures.push({path:item.path,reason:error instanceof Error?error.message:'fetch-error'});}}};
 await Promise.all(Array.from({length:Math.min(4,candidates.length)},worker));
 return {ranked:rerankContent(entries,query,documents),diagnostics:{candidateLimit:limit,scanned:documents.size,eligible:scanCandidates(entries,Number.MAX_SAFE_INTEGER).length,maxBytesPerFile:32000,failures,truncatedFiles,stoppedForThrottle,warning:'Bounded lexical scan. Unscanned and truncated content can miss relevant files.'},documents};
}
