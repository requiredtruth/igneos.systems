/**
 * MCP stdio transport: newline-delimited JSON-RPC 2.0 on stdin and stdout.
 *
 * stdout carries protocol messages only. Diagnostics go to stderr. Tool calls
 * run with bounded concurrency; everything else keeps its arrival order.
 *
 * @module
 */

import process from "node:process";
import { type Bridge, type BridgeOptions, makeBridge } from "./bridge.ts";
import { MAX_CONCURRENCY, MAX_REQUEST_BYTES } from "./constants.ts";
import { RPC, rpcError } from "./jsonrpc.ts";

/** One line read from the input stream. */
export interface InputLine {
  /** The line's bytes without the line break. Empty when `oversized`. */
  bytes: Uint8Array;
  /** True when the line was longer than the limit and has been discarded. */
  oversized: boolean;
}

/**
 * Split a byte stream into lines without ever buffering more than `limit`
 * bytes of a single line. A trailing carriage return is removed.
 *
 * @param input Chunks of bytes, for example `process.stdin`.
 * @param limit Longest accepted line in bytes.
 */
export async function* readLines(input: AsyncIterable<Uint8Array | string>, limit: number = MAX_REQUEST_BYTES): AsyncGenerator<InputLine> {
  const encoder = new TextEncoder();
  let pending: Uint8Array[] = [];
  let size = 0;
  let oversized = false;
  const flush = (): InputLine => {
    let bytes: Uint8Array = new Uint8Array(0);
    if (!oversized) {
      bytes = new Uint8Array(size);
      let offset = 0;
      for (const part of pending) {
        bytes.set(part, offset);
        offset += part.byteLength;
      }
      if (bytes.byteLength > 0 && bytes[bytes.byteLength - 1] === 13) bytes = bytes.subarray(0, bytes.byteLength - 1);
      if (bytes.byteLength > limit) {
        oversized = true;
        bytes = new Uint8Array(0);
      }
    }
    const line: InputLine = { bytes, oversized };
    pending = [];
    size = 0;
    oversized = false;
    return line;
  };
  for await (const chunk of input) {
    const bytes = typeof chunk === "string" ? encoder.encode(chunk) : chunk;
    let start = 0;
    while (start < bytes.byteLength) {
      const end = bytes.indexOf(10, start);
      const segment = bytes.subarray(start, end === -1 ? bytes.byteLength : end);
      // One byte of slack lets a line of exactly `limit` bytes end with a carriage return.
      if (!oversized && size + segment.byteLength <= limit + 1) {
        pending.push(segment);
        size += segment.byteLength;
      } else {
        oversized = true;
        pending = [];
        size = 0;
      }
      if (end === -1) break;
      yield flush();
      start = end + 1;
    }
  }
  if (oversized || size > 0) yield flush();
}

/** Collaborators for {@link serve}; the defaults use the process's stdio. */
export interface ServeOptions extends BridgeOptions {
  /** Input stream. Defaults to `process.stdin`. */
  input?: AsyncIterable<Uint8Array | string>;
  /** Writes one complete line (without the line break) to the client. */
  write?: (line: string) => Promise<void>;
  /** A prepared bridge; when omitted one is created from the other options. */
  bridge?: Bridge;
}

function stdoutWriter(): (line: string) => Promise<void> {
  return (line: string) =>
    new Promise<void>((resolve, reject) => {
      process.stdout.write(line + "\n", (error?: Error | null) => error ? reject(error) : resolve());
    });
}

/**
 * Run the stdio server until the input ends, then end the server session.
 *
 * @param options Optional streams, bridge and bridge collaborators.
 */
export async function serve(options: ServeOptions = {}): Promise<void> {
  const log = options.log ?? ((line: string) => {
    process.stderr.write(`igneos-mcp: ${line}\n`);
  });
  const bridge = options.bridge ?? makeBridge({ ...options, log });
  const input = options.input ?? (process.stdin as AsyncIterable<Uint8Array | string>);
  const rawWrite = options.write ?? stdoutWriter();

  // One writer at a time, so two responses can never interleave on stdout.
  let writing: Promise<void> = Promise.resolve();
  let closed = false;
  const write = (line: string): Promise<void> => {
    writing = writing.then(async () => {
      if (closed) return;
      try {
        await rawWrite(line);
      } catch {
        closed = true; // the client closed its end; stop writing quietly
      }
    });
    return writing;
  };

  const process1 = async (bytes: Uint8Array): Promise<void> => {
    try {
      const reply = await bridge.handle(bytes, (extra) => void write(extra));
      if (reply !== null) await write(reply);
    } catch {
      log("internal error while handling a message");
      await write(rpcError(null, RPC.transport, "Internal transport error."));
    }
  };

  let ordered: Promise<void> = Promise.resolve();
  const tools = new Set<Promise<void>>();
  for await (const line of readLines(input)) {
    if (closed) break;
    if (line.oversized) {
      await write(rpcError(null, RPC.invalidRequest, "Request too large."));
      continue;
    }
    if (line.bytes.byteLength === 0) continue;
    const kind = bridge.classify(line.bytes);
    if (kind === "tool") {
      await ordered;
      while (tools.size >= MAX_CONCURRENCY) await Promise.race(tools);
      const task: Promise<void> = process1(line.bytes).finally(() => tools.delete(task));
      tools.add(task);
    } else if (kind === "barrier") {
      await ordered;
      await Promise.all(tools);
      ordered = process1(line.bytes);
      await ordered;
    } else {
      const previous = ordered;
      ordered = previous.then(() => process1(line.bytes));
    }
  }
  await ordered;
  await Promise.all(tools);
  await writing;
  await bridge.close();
}
