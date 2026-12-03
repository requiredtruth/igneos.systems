import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBridge, priceCeilingAtomic, authorizedAmount } from '../lib/bridge.mjs';

test('USDC ceiling parses exact atomic units, rejects scientific notation', () => {
  assert.equal(priceCeilingAtomic('0.002001'), 2001n);
  assert.equal(priceCeilingAtomic('0'), 0n);
  assert.equal(priceCeilingAtomic(undefined), null);
  for (const raw of ['NaN', '-1', '2e-3', '0.0000001', ' 0.01']) assert.throws(() => priceCeilingAtomic(raw));
});
test('authorization takes maximum amount, including encoded v2 payload', () => {
  const p = {accepted:{amount:'2000'},payload:{authorization:{value:'5000'}}};
  assert.equal(authorizedAmount(p),5000n);
  assert.equal(authorizedAmount(Buffer.from(JSON.stringify(p)).toString('base64url')),5000n);
  assert.equal(authorizedAmount({accepted:{amount:'2000'},payload:{authorization:{value:'not-a-number'}}}),null);
});
test('ceiling rejects over-limit, invalid and unreadable payment before network; exact limit forwards once', async () => {
  let calls=0;
  const transport=async body=>{calls++;const m=JSON.parse(body);return {status:200,contentType:'application/json',body:Buffer.from(JSON.stringify({jsonrpc:'2.0',id:m.id,result:{ok:true}}))};};
  const raw=(payment,id=1)=>JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params:{name:'fixture',_meta:{'x402/payment':payment}}});
  const bridge=makeBridge(transport,{IGNEOS_MAX_PRICE_USDC:'0.002'});
  assert.match(JSON.parse(await bridge(raw({accepted:{amount:'2001'}}))).error.message,/exceeds/);
  assert.match(JSON.parse(await bridge(raw({fixture:true}))).error.message,/Cannot read/);
  assert.match(JSON.parse(await makeBridge(transport,{IGNEOS_MAX_PRICE_USDC:'bad'})(raw({accepted:{amount:'2000'}}))).error.message,/Invalid/);
  const notification=JSON.parse(raw({accepted:{amount:'2000'}})); delete notification.id;
  assert.equal(await bridge(JSON.stringify(notification)),null);
  assert.equal(calls,0);
  assert.equal(JSON.parse(await bridge(raw({accepted:{amount:'2000'}}))).result.ok,true);
  assert.equal(calls,1);
});
