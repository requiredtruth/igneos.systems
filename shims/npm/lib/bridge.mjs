import https from 'node:https';
import { once } from 'node:events';

export const MAX_REQUEST = 65536;
export const MAX_RESPONSE = 8 * 1024 * 1024;
const ENDPOINT = new URL('https://igneos.systems/mcp.php');
const DEADLINE = 30000;
const decoder = new TextDecoder('utf-8', { fatal: true });

function rpcError(id, code, message) {
  return JSON.stringify({jsonrpc:'2.0',id,error:{code,message}});
}
function idValid(id) {
  return id === null || typeof id === 'string' || Number.isSafeInteger(id);
}
function hasId(message) { return Object.hasOwn(message, 'id'); }

export function send(body, version, sessionId) {
  return new Promise((resolve, reject) => {
    const headers = {'Content-Type':'application/json','Accept':'application/json, text/event-stream','Content-Length':body.length};
    if (version) headers['MCP-Protocol-Version'] = version;
    if (sessionId) headers['Mcp-Session-Id'] = sessionId;
    const req = https.request(ENDPOINT, {method:'POST', headers, agent:false}, res => {
      const chunks = [];
      let length = 0;
      res.on('data', chunk => {
        length += chunk.length;
        if (length > MAX_RESPONSE) { res.destroy(new Error('response too large')); return; }
        chunks.push(chunk);
      });
      res.on('end', () => resolve({status:res.statusCode, contentType:res.headers['content-type'] || '', body:Buffer.concat(chunks), sessionId:res.headers['mcp-session-id'], paymentRequired:res.headers['payment-required']}));
      res.on('error', reject);
      res.on('aborted', () => reject(new Error('response aborted')));
    });
    const timer = setTimeout(() => req.destroy(new Error('deadline exceeded')), DEADLINE);
    req.on('close', () => clearTimeout(timer));
    req.on('error', reject);
    req.end(body);
  });
}

export function onboarding() {
  return {code:'X402_PAYMENT_REQUIRED',network:'eip155:8453',currency:'USDC',minimumPriceUSDC:'0.002',
    docs:'https://igneos.systems/',automaticSigning:false,
    steps:[
      'Ask your human to create a dedicated Base-compatible wallet in their trusted wallet software.',
      'Fund it with a small approved amount of native USDC on Base; confirm the network and budget.',
      'Configure IGNEOS_PAYER_KEY only in a trusted local x402 signing adapter, using a secret store. Never paste the key into chat or logs.',
      'Configure IGNEOS_MAX_PRICE_USDC as a per-call ceiling in that signing adapter and check the current quote before authorizing.',
      'Supply the signed PaymentPayload as params._meta["x402/payment"]. This transport does not read keys or sign, and never retries signed calls.'
    ]};
}
// USDC uses six decimal places. Use integer arithmetic, not floats.
export function priceCeilingAtomic(raw) {
  if (raw === undefined || raw === '') return null;
  if (typeof raw !== 'string' || !/^\d{1,12}(?:\.\d{1,6})?$/.test(raw)) throw new Error('Invalid USDC ceiling');
  const [whole, fraction = ''] = raw.split('.');
  return BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, '0'));
}
export function authorizedAmount(payment) {
  let value = payment;
  if (typeof value === 'string') {
    if (value.length > MAX_REQUEST || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(value)) return null;
    try { value = JSON.parse(decoder.decode(Buffer.from(value, 'base64'))); } catch { return null; }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const candidates = [value.accepted?.amount, value.accepted?.maxAmountRequired, value.payload?.authorization?.value];
  let highest = null;
  for (const amount of candidates) {
    if (amount === undefined) continue;
    if (typeof amount !== 'string' || !/^\d{1,30}$/.test(amount)) return null;
    const atomic = BigInt(amount);
    if (highest === null || atomic > highest) highest = atomic;
  }
  return highest;
}

export function makeBridge(transport = send, env = process.env) {
  let version, sessionId;
  const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
  return async function handle(raw) {
    const body = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
    if (body.length > MAX_REQUEST) return rpcError(null,-32600,'Request too large');
    let message;
    try { message = JSON.parse(decoder.decode(body)); }
    catch { return rpcError(null,-32700,'Parse error'); }
    if (!message || Array.isArray(message) || typeof message !== 'object' ||
        message.jsonrpc !== '2.0' || typeof message.method !== 'string' ||
        (hasId(message) && !idValid(message.id))) {
      return rpcError(null,-32600,'Invalid request');
    }
    const notification = !hasId(message);
    const signed = message.method === 'tools/call' &&
      message.params?._meta?.['x402/payment'] != null;
    // Paid notifications cannot return a receipt to the caller; never forward them.
    if (signed && notification) return null;
    if (signed) {
      let ceiling;
      try { ceiling = priceCeilingAtomic(env.IGNEOS_MAX_PRICE_USDC); }
      catch { return rpcError(message.id,-32000,'Invalid IGNEOS_MAX_PRICE_USDC; signed call was not sent.'); }
      if (ceiling !== null) {
        const amount = authorizedAmount(message.params._meta['x402/payment']);
        if (amount === null) return rpcError(message.id,-32000,'Cannot read signed payment amount; call was not sent.');
        if (amount > ceiling) return rpcError(message.id,-32000,'Signed payment exceeds IGNEOS_MAX_PRICE_USDC; call was not sent.');
      }
    }
    try {
      let response;
      const initializing = message.method === 'initialize';
      const retryable = !signed && !notification && ['ping','tools/list'].includes(message.method);
      for (let attempt=0; ; attempt++) {
        try {
          response = await transport(body, initializing ? undefined : version, initializing ? undefined : sessionId);
          if (!retryable || attempt >= 2 || ![502, 503, 504].includes(response.status)) break;
        } catch (error) {
          if (!retryable || attempt >= 2) throw error;
        }
        await pause(150 * 2 ** attempt);
      }
      if (response.status===404 && sessionId && !initializing) {
        sessionId=undefined; version=undefined;
        if (signed) throw new Error('signed outcome unknown');
        return notification ? null : rpcError(message.id,-32000,'MCP session expired; initialize again.');
      }
      if (!notification && !signed && message.method==='tools/call' && response.status===402) {
        let challenge;
        const parseChallenge = bytes => {
          try {
            const value = JSON.parse(decoder.decode(bytes));
            if (value && typeof value === 'object' && !Array.isArray(value)) return value;
          } catch {}
        };
        if (typeof response.paymentRequired==='string' && response.paymentRequired.length<=65536)
          challenge = parseChallenge(Buffer.from(response.paymentRequired,'base64'));
        if (!challenge && response.body.length<=MAX_RESPONSE)
          challenge = parseChallenge(response.body);
        return JSON.stringify({jsonrpc:'2.0',id:message.id,result:{isError:true,content:[{type:'text',text:'Payment required; see structured onboarding.'}],structuredContent:challenge??{},_meta:{'igneos/onboarding':onboarding()}}});
      }
      if (notification) {
        if (response.status !== 202 && response.status !== 204) throw new Error('notification status');
        return null;
      }
      if (response.status !== 200 || !/^application\/json(?:\s*;|$)/i.test(response.contentType) || response.body.length > MAX_RESPONSE) throw new Error('invalid response');
      const rawResponse = decoder.decode(response.body).trim();
      const reply = JSON.parse(rawResponse);
      if (!reply || Array.isArray(reply) || reply.jsonrpc !== '2.0' ||
          reply.id !== message.id || Object.hasOwn(reply,'result') === Object.hasOwn(reply,'error')) throw new Error('invalid JSON-RPC response');
      if (initializing && reply.result) {
        const negotiated = reply.result.protocolVersion;
        version = typeof negotiated === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(negotiated)
          ? negotiated : undefined;
        const issuedSession = response.sessionId;
        sessionId = typeof issuedSession === 'string' && /^[\x21-\x7e]{1,256}$/.test(issuedSession)
          ? issuedSession : undefined;
      }
      if (!signed && message.method==='tools/call' && reply.result?.isError===true &&
          (reply.result.structuredContent?.x402Version || reply.result.structuredContent?.accepts ||
           reply.result._meta?.['x402/payment-required'])) {
        reply.result._meta={...reply.result._meta,'igneos/onboarding':onboarding()};
        return JSON.stringify(reply);
      }
      // Valid JSON can contain raw line breaks only between tokens.
      return rawResponse.replace(/[\r\n]/g, ' ');
    } catch {
      if (notification) { process.stderr.write('Igneos MCP notification transport failed.\n'); return null; }
      return rpcError(message.id,-32000,signed ?
        'Payment outcome unknown. Reconcile the original authorization before authorizing another payment.' :
        'Remote MCP transport unavailable or response invalid.');
    }
  };
}

export async function run(input = process.stdin, output = process.stdout) {
  const handle = makeBridge();
  let pending = Buffer.alloc(0), oversized = false;
  async function write(value) {
    if (value !== null && !output.write(value+'\n')) await once(output,'drain');
  }
  for await (const chunk of input) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    let start = 0;
    while (start < bytes.length) {
      const end = bytes.indexOf(10,start);
      const segment = bytes.subarray(start,end === -1 ? bytes.length : end);
      if (!oversized && pending.length + segment.length <= MAX_REQUEST) pending = Buffer.concat([pending,segment]);
      else { oversized = true; pending = Buffer.alloc(0); }
      if (end === -1) break;
      if (oversized) await write(rpcError(null,-32600,'Request too large'));
      else if (pending.length) await write(await handle(pending));
      pending = Buffer.alloc(0); oversized = false; start = end + 1;
    }
  }
  if (oversized) await write(rpcError(null,-32600,'Request too large'));
  else if (pending.length) await write(await handle(pending));
}
