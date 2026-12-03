#!/usr/bin/env node
import { run, makeBridge, onboarding } from '../lib/bridge.mjs';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
const args=process.argv.slice(2);
const cache=join(homedir(),'.cache','igneos-mcp');
const file=join(cache,'tools.json');
async function live(){
  const handle=makeBridge();
  const call=async(id,method,params={})=>JSON.parse(await handle(JSON.stringify({jsonrpc:'2.0',id,method,params})));
  const init=await call(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'igneos-mcp-cli',version:'0.1.0'}});
  if(!init.result)throw Error('Initialize failed');
  await handle(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'}));
  const list=await call(2,'tools/list');
  if(!Array.isArray(list.result?.tools))throw Error('Tools list failed');
  return {protocolVersion:init.result.protocolVersion,tools:list.result.tools,nextCursor:list.result.nextCursor??null,fetchedAt:Date.now()};
}
async function diagnostics(){
  const action=args.find(a=>['--doctor','--list-tools','--check-wallet'].includes(a));
  if(!action||args.some(a=>!['--doctor','--list-tools','--check-wallet','--refresh'].includes(a)))throw Error('Usage: igneos-mcp [--doctor|--list-tools|--check-wallet] [--refresh]');
  if(action==='--check-wallet'){
    console.log(JSON.stringify({configured:!!process.env.IGNEOS_PAYER_KEY,priceCeilingConfigured:!!process.env.IGNEOS_MAX_PRICE_USDC,balanceVerified:false,onboarding:onboarding()},null,2));return;
  }
  let data;
  if(action==='--list-tools'&&!args.includes('--refresh')){
    try{const c=JSON.parse(await readFile(file,'utf8'));if(Date.now()-c.fetchedAt<300000&&Array.isArray(c.tools))data=c;}catch{}
  }
  if(!data){
    data=await live();
    if(action==='--list-tools'){
      try{await mkdir(cache,{recursive:true,mode:0o700});const tmp=file+'.'+process.pid;await writeFile(tmp,JSON.stringify(data),{mode:0o600,flag:'wx'});await rename(tmp,file);}catch{}
    }
  }
  console.log(JSON.stringify(action==='--doctor'?{ok:true,protocolVersion:data.protocolVersion,toolCountFirstPage:data.tools.length,hasMore:!!data.nextCursor,paidProbe:false}:data,null,2));
}
if(args.length){try{await diagnostics();}catch(e){process.stderr.write('Igneos diagnostics failed: '+e.message+'\n');process.exitCode=1;}}else await run();
