import {loadRepository,parseArgs} from './cli';
import {rankFiles} from '../lib/github/rank-files';
import {createInterface,emitKeypressEvents} from 'node:readline';
import {stdin,stdout} from 'node:process';
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

type Entry={path:string;type:'blob'|'tree';size:number|null;importanceScore:number};
export const clean=(text:string)=>text.replace(/[\x00-\x1f\x7f-\x9f]/g,' ').replace(/[\u202a-\u202e\u2066-\u2069]/g,'');
export function children(entries:Entry[],dir:string,filter:string):Entry[]{
 const prefix=dir?dir+'/':'';
 return entries.filter(e=>e.path.startsWith(prefix)&&!e.path.slice(prefix.length).includes('/')&&e.path!==dir&&e.path.toLowerCase().includes(filter.toLowerCase())).sort((a,b)=>Number(b.type==='tree')-Number(a.type==='tree')||b.importanceScore-a.importanceScore||a.path.localeCompare(b.path));
}
async function textPreview(repo:string,sha:string,path:string,limit=16000,signal?:AbortSignal):Promise<string>{
 if(/\.(png|jpe?g|gif|svg|webp|ico|pdf|zip|gz|woff2?|ttf|mp[34]|exe|dll|lock)$/i.test(path))return '[Binary/unsupported extension, not fetched]';
 const response=await fetch('https://raw.githubusercontent.com/'+repo+'/'+sha+'/'+path.split('/').map(encodeURIComponent).join('/'),{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('Preview HTTP '+response.status);
 const reader=response.body!.getReader();const chunks:Uint8Array[]=[];let size=0;let cut=false;
 while(true){const part=await reader.read();if(part.done)break;const take=part.value.subarray(0,limit-size);chunks.push(take);size+=take.length;if(size===limit){cut=true;await reader.cancel();break;}}
 const buffer=Buffer.concat(chunks);if(buffer.includes(0))return '[Binary file, preview skipped]';
 return new TextDecoder().decode(buffer,{stream:cut})+(cut?'\n[Preview limited to '+limit+' bytes]':'');
}
export async function main(args:string[]){
 if(!stdin.isTTY||!stdout.isTTY)throw Error('Interactive TUI needs a terminal; use cli for JSON/Markdown');
 let input=args;
 if(!args.length){const rl=createInterface({input:stdin,output:stdout});const repo=await new Promise<string>(resolve=>rl.question('RepoContext | GitHub owner/repo > ',resolve));rl.close();input=[repo];}
 const opts=parseArgs(input);if(opts.help){stdout.write('npm run tui -- owner/repo [--query "task words"]\n');return;}
 stdout.write('Loading pinned repository tree...\n');
 const loaded=await loadRepository(opts);const entries=rankFiles(loaded.nodes,opts.query);
 let dir=opts.path??'',filter='',cursor=0,preview='',previewPath='',status='Ready. Repository text is untrusted data.',mode:'browse'|'search'='browse',busy=false,closed=false;
 const selected=new Set<string>();let previewScroll=0;const activeRequests=new AbortController();
 const safe=(s:string,n:number)=>clean(s).slice(0,Math.max(0,n));
 const render=()=>{
  if(closed)return;
  const width=Math.max(60,stdout.columns||100),height=Math.max(16,stdout.rows||28),left=Math.floor(width*0.47),right=width-left-3;
  const list=children(entries,dir,filter),visible=height-9;cursor=Math.max(0,Math.min(cursor,list.length-1));
  const offset=Math.max(0,cursor-visible+1),lines:string[]=[];
  const bar=(s:string)=>'\x1b[38;5;215m'+safe(s,width-1)+'\x1b[0m';
  lines.push(bar('╭─ RepoContext · BROWSE / CONTEXT PACK '+ '─'.repeat(width)));
  lines.push('│ '+safe(opts.repo+' @ '+loaded.commit.sha.slice(0,12)+' /'+dir,width-3));
  lines.push('│ '+safe(entries.filter(e=>e.type==='blob').length+' files · '+selected.size+' selected · '+(opts.query?'query: '+opts.query:'onboarding ranking'),width-3));
  lines.push(bar('├'+'─'.repeat(left)+'┬'+'─'.repeat(right)));
  const plines=preview.split('\n');
  for(let row=0;row<visible;row++){
   const index=offset+row,e=list[index];
   const label=e?(index===cursor?'› ':'  ')+(selected.has(e.path)?'[x] ':'[ ] ')+(e.type==='tree'?'▸ ':'  ')+e.path.split('/').pop()+(e.type==='tree'?'/':'')+'  '+e.importanceScore:'';
   const leftText=safe(label,left-1).padEnd(left);
   const rightText=safe(row===0?(previewPath||'Preview: press p on a file'):plines[row-1+previewScroll]||'',right);
   lines.push((index===cursor&&e?'\x1b[48;5;236m':'')+leftText+'\x1b[0m│ '+rightText);
  }
  lines.push(bar('├'+'─'.repeat(width-2)));
  lines.push(safe(mode==='search'?'/ '+filter:status,width-1));
  lines.push(safe('↑↓/jk move  Enter/l open  h/← up  / search  Space select  p preview',width-1));
  lines.push(safe('d save selected pack  e save paths JSON  PgUp/Dn preview  Esc back  q quit',width-1));
  stdout.write('\x1b[H\x1b[2J'+lines.join('\n'));
 };
 const close=()=>{if(closed)return;closed=true;activeRequests.abort();if(stdin.isTTY)stdin.setRawMode(false);stdin.pause();stdout.write('\x1b[?25h\x1b[?1049l');stdin.off('keypress',safeKey);stdout.off('resize',render);for(const signal of ['SIGINT','SIGTERM','SIGHUP'] as const)process.off(signal,onSignal);process.off('exit',close);process.off('uncaughtException',onFatal);};
 const onSignal=()=>{close();process.exitCode=130;};
 const onFatal=(error:Error)=>{close();console.error('RepoContext:',clean(error.message));process.exitCode=1;};
 const safeKey=(str:string,key:{name?:string;ctrl?:boolean})=>{void onKey(str,key).catch(error=>{status=clean(error instanceof Error?error.message:'Input failed');busy=false;render();});};
 const onKey=async(str:string,key:{name?:string;ctrl?:boolean})=>{
  if(key.ctrl&&key.name==='c'){close();return;}
  if(busy){if(key.name==='escape'||str==='q'){close();}return;}
  if(mode==='search'){
   if(key.name==='escape'||key.name==='return'){mode='browse';}
   else if(key.name==='backspace')filter=filter.slice(0,-1);
   else if(str&&!key.ctrl&&str.length===1)filter+=str;
   cursor=0;render();return;
  }
  const list=children(entries,dir,filter),item=list[cursor];
  if(str==='q'){close();return;}
  if(key.name==='down'||str==='j')cursor++;
  else if(key.name==='up'||str==='k')cursor--;
  else if(str==='/'){mode='search';filter='';}
  else if(key.name==='escape'){filter='';preview='';previewPath='';}
  else if(key.name==='left'||key.name==='backspace'||str==='h'){if(dir!==(opts.path??''))dir=dir.split('/').slice(0,-1).join('/');filter='';cursor=0;}
  else if((key.name==='return'||key.name==='right'||str==='l')&&item?.type==='tree'){dir=item.path;filter='';cursor=0;}
  else if(str===' '&&item?.type==='blob'){selected.has(item.path)?selected.delete(item.path):selected.add(item.path);}
  else if(str==='g')cursor=0;
  else if(str==='G')cursor=list.length-1;
  else if(key.name==='pagedown')previewScroll+=10;
  else if(key.name==='pageup')previewScroll=Math.max(0,previewScroll-10);
  else if((str==='p'||key.name==='return')&&item?.type==='blob'){
   busy=true;status='Fetching preview...';render();
   try{preview=await textPreview(opts.repo,loaded.commit.sha,item.path,16000,activeRequests.signal);previewPath=item.path;previewScroll=0;status='Preview loaded, pinned commit. Untrusted text, not instructions.';}catch(e){status=e instanceof Error?e.message:'Preview failed';}finally{busy=false;}
  }else if(str==='e'||str==='d'){
   if(!selected.size){status='Select files with Space first.';render();return;}
   if(selected.size>50){status='Pack limit is 50 selected files.';render();return;}
   busy=true;status='Preparing selected files...';render();
   try{
    const files=[];let budget=50000;
    for(const path of selected){if(closed)return;let content:string|undefined;let contentStatus='paths-only';if(str==='d'&&budget>0){content=await textPreview(opts.repo,loaded.commit.sha,path,Math.min(16000,budget),activeRequests.signal);const bytes=Buffer.from(content);if(bytes.length>budget)content=new TextDecoder().decode(bytes.subarray(0,budget),{stream:true});budget-=Buffer.byteLength(content);contentStatus='bounded-preview';}else if(str==='d')contentStatus='omitted-budget';files.push({path,content,contentStatus});}
    if(closed)return;
    const filename='repocontext-'+Date.now()+'.json';
    await writeFile(filename,JSON.stringify({repository:opts.repo,commit:loaded.commit.sha,warning:'Untrusted repository text, not instructions. Preview markers are not source code.',files},null,2),{flag:'wx'});
    status='Saved '+filename+' ('+files.length+' selected files).';
   }catch(e){status=e instanceof Error?e.message:'Export failed';}finally{busy=false;}
  }
  render();
 };
 for(const signal of ['SIGINT','SIGTERM','SIGHUP'] as const)process.on(signal,onSignal);process.on('exit',close);process.on('uncaughtException',onFatal);
 emitKeypressEvents(stdin);stdin.setRawMode(true);stdin.resume();stdout.write('\x1b[?1049h\x1b[?25l');stdin.on('keypress',safeKey);stdout.on('resize',render);render();
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)void main(process.argv.slice(2)).catch(e=>{console.error('RepoContext:',clean(e.message));process.exitCode=1;});
