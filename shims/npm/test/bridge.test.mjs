import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBridge, MAX_REQUEST } from '../lib/bridge.mjs';
const response = reply => ({status:200,contentType:'application/json',body:Buffer.from(JSON.stringify(reply))});
test('preserves tool schemas, prices, payment challenge, signed metadata and receipts', async () => {
  const requests = [];
  const bridge = makeBridge(async (body,version) => {
    const request=JSON.parse(body); requests.push({request,version});
    const result=request.method==='initialize'?{protocolVersion:'2025-11-25'}:request.method==='tools/list'?{tools:[{name:'test',inputSchema:{type:'object'},_meta:{'x402/price':'0.002'}}]}:request.params?._meta?{structuredContent:{value:42},_meta:{'x402/payment-response':{success:true,transaction:'fixture'}}}:{isError:true,structuredContent:{x402Version:2,accepts:[{amount:'2000'}]}};
    return response({jsonrpc:'2.0',id:request.id,result});
  });
  const call = (id,method,params) => bridge(JSON.stringify({jsonrpc:'2.0',id,method,params})).then(JSON.parse);
  await call(1,'initialize',{}); const list=await call(2,'tools/list',{});
  assert.equal(list.result.tools[0]._meta['x402/price'],'0.002');
  assert.equal(requests[1].version,'2025-11-25');
  const quote=await call(3,'tools/call',{name:'test'});
  assert.equal(quote.result.structuredContent.accepts[0].amount,'2000');
  const payment={x402Version:2,fixture:'offline'};
  const receipt=await call(4,'tools/call',{name:'test',_meta:{'x402/payment':payment}});
  assert.deepEqual(requests[3].request.params._meta['x402/payment'],payment);
  assert.equal(receipt.result._meta['x402/payment-response'].success,true);
});
test('signed failures never retry, disclose uncertainty', async () => {
  let calls=0; const bridge=makeBridge(async()=>{calls++;throw Error('offline');});
  const result=JSON.parse(await bridge(JSON.stringify({jsonrpc:'2.0',id:5,method:'tools/call',params:{_meta:{'x402/payment':{fixture:true}}}})));
  assert.equal(calls,1); assert.match(result.error.message,/outcome unknown/);
});
test('notifications, invalid requests, redirect refusal',async()=>{
  let calls=0;const bridge=makeBridge(async()=>{calls++;return {status:202,body:Buffer.alloc(0)};});
  assert.equal(await bridge('{"jsonrpc":"2.0","method":"notifications/initialized"}'),null);
  assert.equal(JSON.parse(await bridge('bad')).error.code,-32700);
  assert.equal(JSON.parse(await bridge(Buffer.alloc(MAX_REQUEST+1))).error.code,-32600);
  assert.equal(calls,1);
  const redirect=makeBridge(async()=>({status:302,body:Buffer.alloc(0)}));
  assert.equal(JSON.parse(await redirect('{"jsonrpc":"2.0","id":1,"method":"ping"}')).error.code,-32000);
});

test('session id is forwarded after initialize and reset on expiry',async()=>{
  const sessions=[];
  const bridge=makeBridge(async(body,version,session)=>{
    const m=JSON.parse(body);sessions.push(session);
    if(m.method==='initialize')return {...response({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2025-11-25'}}),sessionId:'session-fixture'};
    return {status:404,body:Buffer.alloc(0)};
  });
  await bridge('{"jsonrpc":"2.0","id":1,"method":"initialize"}');
  const err=JSON.parse(await bridge('{"jsonrpc":"2.0","id":2,"method":"ping"}'));
  assert.deepEqual(sessions,[undefined,'session-fixture']);assert.match(err.error.message,/initialize again/);
});
test('unsigned HTTP 402 yields actionable onboarding without signing',async()=>{
  const challenge={x402Version:2,accepts:[{amount:'2000'}]};
  const bridge=makeBridge(async()=>({status:402,body:Buffer.from(JSON.stringify(challenge))}));
  const r=JSON.parse(await bridge('{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"example"}}'));
  assert.deepEqual(r.result.structuredContent,challenge);assert.equal(r.result._meta['igneos/onboarding'].automaticSigning,false);
});
test('only discovery transport failures retry',async()=>{
  let calls=0;const bridge=makeBridge(async(body)=>{calls++;if(calls===1)throw Error('temporary');return response({jsonrpc:'2.0',id:JSON.parse(body).id,result:{tools:[]}});});
  await bridge('{"jsonrpc":"2.0","id":1,"method":"tools/list"}');assert.equal(calls,2);
});

test('discovery follows cursors, never calls tools/call, reports price range', async () => {
  const { discover, priceRange } = await import('../lib/discovery.mjs');
  const methods = [];
  const bridge = makeBridge(async body => {
    const m = JSON.parse(body); methods.push(m.method);
    if (!Object.hasOwn(m, 'id')) return {status:202, body:Buffer.alloc(0)};
    const page = m.params?.cursor === 'p2'
      ? {tools:[{name:'b',_meta:{'x402/price':{usd:'0.020'}}}]}
      : {tools:[{name:'a',_meta:{'x402/price':{usd:'0.002'}}}], nextCursor:'p2'};
    const result = m.method === 'initialize' ? {protocolVersion:'2025-11-25', serverInfo:{name:'fixture'}} : page;
    return response({jsonrpc:'2.0', id:m.id, result});
  });
  const d = await discover(bridge, 'test');
  assert.deepEqual(d.tools.map(t => t.name), ['a','b']);
  assert.equal(d.pages, 2); assert.equal(d.truncated, false);
  assert.ok(!methods.includes('tools/call'));
  assert.deepEqual(priceRange(d.tools), {minUSDC:'0.002', maxUSDC:'0.020', priced:2});
});

test('temporary upstream HTTP failures retry discovery but never tool execution', async () => {
  for (const [method, params, expected] of [
    ['tools/list', {}, 2], ['tools/call', {name:'quote'}, 1],
    ['tools/call', {name:'paid', _meta:{'x402/payment':'fixture'}}, 1]
  ]) {
    let attempts = 0;
    const bridge = makeBridge(async () => {
      attempts++;
      if (attempts === 1) return {status:503, body:Buffer.alloc(0)};
      return response({jsonrpc:'2.0', id:1, result:{tools:[]}});
    }, {});
    const reply = JSON.parse(await bridge(JSON.stringify({jsonrpc:'2.0', id:1, method, params})));
    assert.equal(attempts, expected);
    if (method === 'tools/list') assert.deepEqual(reply.result.tools, []);
    else assert.equal(reply.error.code, -32000);
  }
});
