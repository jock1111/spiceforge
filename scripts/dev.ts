/**
 * Development server for the SpiceForge dashboard.
 *
 * esbuild watches the real app entry, the harness installs a demo Spicetify
 * host, and a tiny SSE endpoint reloads the browser after every rebuild.
 * Serves loopback only: nothing is exposed to the network.
 */
import { watch } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { context, type Plugin } from "esbuild";

const root = join(import.meta.dir, "..");
const outdir = join(root, "dist-dev");
const port = Number(process.env.SPICEFORGE_PORT ?? 5178);

const encoder = new TextEncoder();
const clients = new Set<ReadableStreamDefaultController<Uint8Array>>();

function broadcast(): void {
  const frame = encoder.encode(`event: reload\ndata: ${Date.now()}\n\n`);
  for (const client of clients) {
    try {
      client.enqueue(frame);
    } catch {
      clients.delete(client);
    }
  }
}

const reloadPlugin: Plugin = {
  name: "spiceforge-dev-reload",
  setup(build) {
    build.onEnd((result) => {
      if (result.errors.length) {
        for (const error of result.errors) {
          const where = error.location ? ` (${error.location.file}:${error.location.line})` : "";
          console.error(`[dev] build error${where}: ${error.text}`);
        }
        return;
      }
      console.log(`[dev] rebuilt ${new Date().toLocaleTimeString()}`);
      broadcast();
    });
  }
};

await mkdir(outdir, { recursive: true });

const ctx = await context({
  entryPoints: [join(root, "dev/harness.tsx")],
  outfile: join(outdir, "harness.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: ["chrome100"],
  jsx: "transform",
  loader: { ".css": "text" },
  sourcemap: "inline",
  define: { "process.env.NODE_ENV": '"development"' },
  plugins: [reloadPlugin],
  logLevel: "silent"
});

await ctx.rebuild();
await ctx.watch();

function fileResponse(path: string, type: string): Response {
  return new Response(Bun.file(path), {
    headers: {
      "content-type": type,
      "cache-control": "no-store"
    }
  });
}

const server = Bun.serve({
  hostname: "127.0.0.1",
  port,
  idleTimeout: 0,
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/__reload") {
      let controllerRef: ReadableStreamDefaultController<Uint8Array> | null = null;
      let heartbeat: ReturnType<typeof setInterval> | null = null;
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controllerRef = controller;
          clients.add(controller);
          controller.enqueue(encoder.encode("retry: 400\n\n"));
          heartbeat = setInterval(() => {
            try {
              controller.enqueue(encoder.encode(": ping\n\n"));
            } catch {
              if (heartbeat) clearInterval(heartbeat);
            }
          }, 15000);
        },
        cancel() {
          if (heartbeat) clearInterval(heartbeat);
          if (controllerRef) clients.delete(controllerRef);
        }
      });
      return new Response(stream, {
        headers: {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache, no-transform",
          connection: "keep-alive"
        }
      });
    }

    if (url.pathname === "/" || url.pathname === "/index.html") {
      return fileResponse(join(root, "dev/index.html"), "text/html; charset=utf-8");
    }
    if (url.pathname === "/harness.js") {
      const built = Bun.file(join(outdir, "harness.js"));
      if (!(await built.exists())) return new Response("harness not built yet", { status: 503 });
      return fileResponse(join(outdir, "harness.js"), "text/javascript; charset=utf-8");
    }
    if (url.pathname === "/dev/shell.css") {
      return fileResponse(join(root, "dev/shell.css"), "text/css; charset=utf-8");
    }
    if (url.pathname === "/favicon.ico") {
      const icon = Bun.file(join(root, "assets/preview.png"));
      if (await icon.exists()) {
        return new Response(icon, { headers: { "content-type": "image/png", "cache-control": "no-store" } });
      }
      return new Response(null, { status: 204 });
    }

    // Single-page fallback so a future route never 404s in development.
    return fileResponse(join(root, "dev/index.html"), "text/html; charset=utf-8");
  }
});

for (const relativePath of ["dev/index.html", "dev/shell.css"]) {
  try {
    watch(join(root, relativePath), () => broadcast());
  } catch {
    /* file watching is best-effort on network drives */
  }
}

console.log(`[dev] SpiceForge harness ready at http://127.0.0.1:${server.port}`);

const shutdown = async (): Promise<void> => {
  console.log("\n[dev] shutting down");
  server.stop(true);
  await ctx.dispose();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
