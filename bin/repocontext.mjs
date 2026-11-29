#!/usr/bin/env node
const args=process.argv.slice(2);let mode=args[0];if(mode==='tui'||mode==='cli'){args.shift();}else{mode=process.stdin.isTTY&&process.stdout.isTTY?'tui':'cli';}process.argv.splice(2,process.argv.length-2,...args);const{fileURLToPath}=await import('node:url');process.argv[1]=fileURLToPath(new URL(mode+'.mjs',import.meta.url));await import('./'+mode+'.mjs');
