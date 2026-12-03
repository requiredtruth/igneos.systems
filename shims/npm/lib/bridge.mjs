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

export function send(body, version) {
  return new Promise((resolve, reject) => {
    const headers = {'Content-Type':'application/json','Accept':'application/json, text/event-stream','Content-Length':body.length};
    if (version) headers['MCP-Protocol-Version'] = version;
    const req = https.request(ENDPOINT, {method:'POST', headers, agent:false}, res => {
      const chunks = [];
      let length = 0;
      res.on('data', chunk => {
        length += chunk.length;
        if (length > MAX_RESPONSE) { res.destroy(new Error('response too large')); return; }
        chunks.push(chunk);
      });
      res.on('end', () => resolve({status:res.statusCode, contentType:res.headers['content-type'] || '', body:Buffer.concat(chunks)}));
      res.on('error', reject);
      res.on('aborted', () => reject(new Error('response aborted')));
    });
    const timer = setTimeout(() => req.destroy(new Error('deadline exceeded')), DEADLINE);
    req.on('close', () => clearTimeout(timer));
    req.on('error', reject);
    req.end(body);
  });
}

export function makeBridge(transport = send) {
  let version;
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
    try {
      const response = await transport(body, version);
      if (notification) {
        if (response.status !== 202 && response.status !== 204) throw new Error('notification status');
        return null;
      }
      if (response.status !== 200 || !/^application\/json(?:\s*;|$)/i.test(response.contentType) || response.body.length > MAX_RESPONSE) throw new Error('invalid response');
      const rawResponse = decoder.decode(response.body).trim();
      const reply = JSON.parse(rawResponse);
      if (!reply || Array.isArray(reply) || reply.jsonrpc !== '2.0' ||
          reply.id !== message.id || Object.hasOwn(reply,'result') === Object.hasOwn(reply,'error')) throw new Error('invalid JSON-RPC response');
      if (message.method === 'initialize' && typeof reply.result?.protocolVersion === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(reply.result.protocolVersion)) version = reply.result.protocolVersion;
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
