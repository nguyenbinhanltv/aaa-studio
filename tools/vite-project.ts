import type { Plugin, Connect } from "vite";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fromStudio } from "./vite-local-guard";

// This endpoint can only access studio-demo. No generic proxy, file path or role from a browser.
export function projectEditor(): Plugin {
  const handler: Connect.NextHandleFunction = async (req, res, next) => {
    if (req.url !== "/__studio/projects/studio-demo/editor") return next();
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    const fail = (status: number, code: string) => {
      res.statusCode = status;
      res.end(JSON.stringify({ code }));
    };
    if (!fromStudio(req) || req.headers["x-studio"] !== "1")
      return fail(403, "FORBIDDEN");
    if (req.method !== "GET" && req.method !== "POST")
      return fail(405, "BAD_METHOD");
    try {
      let input;
      if (req.method === "POST") {
        if (req.headers["content-type"] !== "application/json")
          return fail(415, "BAD_TYPE");
        const parts: Buffer[] = [];
        let size = 0;
        for await (const part of req) {
          size += part.length;
          if (size > 32 * 1024 ** 2) return fail(413, "BODY_LIMIT");
          parts.push(part);
        }
        input = JSON.parse(Buffer.concat(parts).toString());
      }
      const lib = await import(
        pathToFileURL(resolve("apps/api/editor.ts")).href
      );
      const response = await lib.localEditor(input);
      res.end(JSON.stringify(response));
    } catch (err) {
      const e = err as Error;
      if (e.message === "STALE_BASE") return fail(412, e.message);
      if (e.name === "ZodError" || e instanceof SyntaxError)
        return fail(422, "BAD_INPUT");
      if (/^[A-Z_]+$/.test(e.message)) return fail(409, e.message);
      return fail(503, "STORE_UNAVAILABLE");
    }
  };
  return {
    name: "local-project",
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}
