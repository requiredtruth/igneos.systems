/**
 * Executable entry point for the Igneos MCP transport.
 *
 * ```sh
 * deno run --allow-net=igneos.systems --allow-env jsr:@igneos/mcp/cli --doctor
 * ```
 *
 * With no arguments it serves MCP over stdio. See the package README for the
 * client configuration blocks and the diagnostic flags.
 *
 * @module
 */

import process from "node:process";
import { main, processEnv } from "./src/cli.ts";

// Runtimes without `import.meta.main` only load this file to run it.
if ((import.meta as { main?: boolean }).main ?? true) {
  // A client that closes its end early must not crash the transport.
  process.stdout.on("error", () => {});
  let code = 1;
  try {
    code = await main(process.argv.slice(2), {
      env: processEnv(),
      out: (text) => void process.stdout.write(text),
      err: (text) => void process.stderr.write(text),
      entry: import.meta.url,
    });
  } catch {
    process.stderr.write("igneos-mcp: internal error\n");
  }
  // Let queued output reach the client before the process ends.
  await new Promise<void>((resolve) => process.stdout.write("", () => resolve()));
  process.exit(code);
}
