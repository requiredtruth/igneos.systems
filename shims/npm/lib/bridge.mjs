import https from 'node:https';
import { once } from 'node:events';
import { PaymentRefused, selectTerms, buildPayment, fromAtomic, journal, loadPayer, createWallet, walletStatus,
  DEFAULT_MAX_PRICE_USDC, DEFAULT_SESSION_BUDGET_USDC } from './payer.mjs';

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
      'With your human\'s agreement call the local tool igneos_wallet_create (or have them run `igneos-mcp --wallet-new`). It creates a dedicated payer wallet on this machine and returns its public address.',
      'Have them send a small amount of native USDC on Base to that address. No ETH is needed; the settlement fee is not charged to the payer.',
      `Call the tool again once the USDC has arrived; no restart is needed. Paid calls are signed locally within the limits IGNEOS_MAX_PRICE_USDC (default ${DEFAULT_MAX_PRICE_USDC} per call) and IGNEOS_SESSION_BUDGET_USDC (default ${DEFAULT_SESSION_BUDGET_USDC} per session). igneos_wallet shows the balance and what was spent.`,
      'The key stays in a local file readable only by this user. Never paste it into chat or logs.',
      'Alternatively supply your own signed x402 PaymentPayload as params._meta["x402/payment"].'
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

// IGNEOS_TOOLS narrows tools/list to the product families a client needs, e.g. "base,solana,domain".
export function toolFilter(raw) {
  if (raw === undefined || raw === '') return null;
  const wanted = String(raw).toLowerCase().split(',').map(part => part.trim().replace(/-/g, '_')).filter(Boolean);
  if (!wanted.length || wanted.some(part => !/^[a-z0-9_]{1,64}$/.test(part))) throw new Error('Invalid IGNEOS_TOOLS');
  return name => typeof name === 'string' && wanted.some(part => name === part || name.startsWith(part + '_'));
}

// Two local tools that manage the payer wallet. They never run a product and are never forwarded.
const NO_INPUT = {type:'object', properties:{}, additionalProperties:false};
export const WALLET_TOOLS = [
  {name:'igneos_wallet', title:'Igneos payer wallet status', inputSchema:NO_INPUT, annotations:{readOnlyHint:true},
    description:'Local, no charge. Shows whether this machine has a payer wallet for the Igneos tools: its public address, spending limits, USDC balance and what this session has spent. Never returns the key and never buys anything.'},
  {name:'igneos_wallet_create', title:'Create the Igneos payer wallet', inputSchema:NO_INPUT,
    description:'Local, no charge. Ask the user first. Creates a dedicated payer wallet on this machine if none exists and returns only its public address. The user then sends a small amount of native USDC on Base to that address, and paid tools work as soon as it arrives. Never returns the key; an existing wallet is never replaced.'},
];

// `payer` is a payer, null, or a function returning one of those (so a wallet created while the server
// runs is picked up without a restart). `wallet` enables the two local tools: {status(payer), create()}.
export function makeBridge(transport = send, env = process.env, payer = null, record = entry => journal(entry, env), wallet = null) {
  let version, sessionId, keep = null;
  try { keep = toolFilter(env.IGNEOS_TOOLS); } catch {}
  const text = value => ({type:'text', text:value});
  const currentPayer = () => typeof payer === 'function' ? payer() : payer;
  async function walletCall(message) {
    let facts;
    try { facts = message.params.name === 'igneos_wallet_create' ? await wallet.create() : await wallet.status(currentPayer()); }
    catch { return JSON.stringify({jsonrpc:'2.0', id:message.id, result:{isError:true, content:[text('The payer wallet could not be read or created on this machine.')]}}); }
    return JSON.stringify({jsonrpc:'2.0', id:message.id, result:{content:[text(JSON.stringify(facts))], structuredContent:facts}});
  }
  // Quote in hand and a local payer configured: sign within limits, send once, never retry.
  async function pay(payer, message, challenge, quoteReply) {
    const spendState = () => ({sessionSpentUSDC: fromAtomic(payer.spent), sessionBudgetUSDC: fromAtomic(payer.budget)});
    let terms;
    try { terms = selectTerms(challenge, payer); }
    catch (error) {
      if (!(error instanceof PaymentRefused)) throw error;
      quoteReply.result.content = [...(quoteReply.result.content ?? []), text(`Not paid. ${error.message}`)];
      quoteReply.result._meta = {...quoteReply.result._meta,
        'igneos/payment': {state:'not_sent', reason:error.reason, detail:error.message, ...spendState()}};
      return JSON.stringify(quoteReply);
    }
    const payment = buildPayment(payer, terms);
    const entry = {tool: message.params?.name ?? null, amountUSDC: fromAtomic(terms.amount),
      network: payer.network.caip2, payer: payer.address, nonce: payment.payload.authorization.nonce};
    const signedBody = Buffer.from(JSON.stringify({...message,
      params: {...message.params, _meta: {...message.params?._meta, 'x402/payment': payment}}}));
    if (signedBody.length > MAX_REQUEST) throw new Error('signed request too large');
    payer.spent += terms.amount; // reserved first: an uncertain outcome must count against the budget
    record({...entry, state:'authorized', validBefore: payment.payload.authorization.validBefore});
    const unknown = () => {
      record({...entry, state:'unknown'});
      return JSON.stringify({jsonrpc:'2.0', id:message.id, result:{isError:true,
        content:[text(`Payment outcome unknown for ${entry.amountUSDC} USDC. The authorization expires at ${new Date(Number(payment.payload.authorization.validBefore) * 1000).toISOString()}; check the payer wallet balance after that before paying for this call again.`)],
        _meta:{'igneos/payment': {state:'unknown', ...entry, ...spendState()}}}});
    };
    let reply;
    try {
      const response = await transport(signedBody, version, sessionId);
      if (response.status !== 200 || !/^application\/json(?:\s*;|$)/i.test(response.contentType) || response.body.length > MAX_RESPONSE) return unknown();
      reply = JSON.parse(decoder.decode(response.body));
    } catch { return unknown(); }
    if (!reply || Array.isArray(reply) || reply.jsonrpc !== '2.0' || reply.id !== message.id || !reply.result || typeof reply.result !== 'object') return unknown();
    const result = reply.result;
    if (result.isError !== true) {
      const transaction = result._meta?.['x402/payment-response']?.transaction ?? null;
      record({...entry, state:'paid', transaction});
      result._meta = {...result._meta, 'igneos/payment': {state:'paid', ...entry, transaction, ...spendState()}};
      return JSON.stringify(reply);
    }
    const body = result.structuredContent ?? {};
    const notCharged = body.charged === false || (body.x402Version === 2 && Array.isArray(body.accepts));
    if (!notCharged) {
      record({...entry, state:'unknown', error: typeof body.error === 'string' ? body.error.slice(0, 80) : null});
      result._meta = {...result._meta, 'igneos/payment': {state:'unknown', ...entry, ...spendState()}};
      return JSON.stringify(reply);
    }
    payer.spent -= terms.amount;
    const reason = typeof body.error === 'string' ? body.error.slice(0, 80) : 'refused';
    record({...entry, state:'refused', reason});
    const hint = /insufficient/i.test(reason)
      ? ` The payer wallet ${payer.address} needs at least ${entry.amountUSDC} USDC on ${payer.network.label}.` : '';
    result.content = [...(result.content ?? []), text(`Not charged: ${reason}.${hint}`)];
    result._meta = {...result._meta, 'igneos/payment': {state:'refused', reason, ...entry, ...spendState()}};
    return JSON.stringify(reply);
  }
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
    if (wallet && !notification && message.method === 'tools/call' && WALLET_TOOLS.some(tool => tool.name === message.params?.name))
      return walletCall(message);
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
        const quoteReply = {jsonrpc:'2.0',id:message.id,result:{isError:true,content:[{type:'text',text:'Payment required.'}],structuredContent:challenge??{}}};
        const httpPayer = currentPayer();
        if (httpPayer) return await pay(httpPayer, message, challenge, quoteReply);
        quoteReply.result.content=[{type:'text',text:'Payment required; see structured onboarding.'}];
        quoteReply.result._meta={'igneos/onboarding':onboarding()};
        return JSON.stringify(quoteReply);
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
        const quotePayer = currentPayer();
        if (quotePayer) return await pay(quotePayer, message, reply.result.structuredContent, reply);
        reply.result._meta={...reply.result._meta,'igneos/onboarding':onboarding()};
        return JSON.stringify(reply);
      }
      if (message.method==='tools/list' && Array.isArray(reply.result?.tools)) {
        if (keep) reply.result.tools = reply.result.tools.filter(tool => keep(tool?.name));
        // Only the last page carries the local tools, so they are listed exactly once.
        if (wallet && !reply.result.nextCursor) {
          const local = WALLET_TOOLS.map(tool => tool.name);
          reply.result.tools = [...reply.result.tools.filter(tool => !local.includes(tool?.name)), ...WALLET_TOOLS];
        }
        if (keep || wallet) return JSON.stringify(reply);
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
  // Loaded on first use and again while absent, so a wallet created mid-session works without a restart.
  let payer = null, warned = null;
  const getPayer = () => {
    if (!payer) {
      try { payer = loadPayer(); }
      catch (error) {
        if (warned !== error.message) process.stderr.write(`Igneos MCP: local payer disabled (${error.message}).\n`);
        warned = error.message;
      }
    }
    return payer;
  };
  getPayer();
  try { toolFilter(process.env.IGNEOS_TOOLS); }
  catch { process.stderr.write('Igneos MCP: IGNEOS_TOOLS ignored (use comma-separated families such as base,solana,domain).\n'); }
  const autopay = (process.env.IGNEOS_AUTOPAY || '').toLowerCase() !== 'off';
  const wallet = {status: current => walletStatus(current),
    create: async () => autopay ? createWallet() : {created:false, note:'IGNEOS_AUTOPAY is off, so no wallet was created.'}};
  const handle = makeBridge(send, process.env, getPayer, undefined, wallet);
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
