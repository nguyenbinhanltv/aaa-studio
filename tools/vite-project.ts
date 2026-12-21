import type { Plugin, Connect } from "vite";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fromStudio } from "./vite-local-guard";

// Only installed packages and projects created by the local editor can be opened.
export function projectEditor(installed: string[]): Plugin {
  const handler: Connect.NextHandleFunction = async (req, res, next) => {
    const match = /^\/__studio\/projects(?:\/([a-z0-9][a-z0-9_-]{0,63})\/editor)?$/.exec(req.url ?? "");
    if (!match) return next();
    const project = match[1];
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
      if (!project || !installed.includes(project)) {
        const dir = await import(pathToFileURL(resolve("apps/api/projects.ts")).href);
        if (!project) {
          res.end(JSON.stringify(req.method === "GET" ? dir.listProjects() : await dir.createProject(input)));
          return;
        }
        if (!dir.listProjects().some((row: {id: string}) => row.id === project))
          return fail(404, "NOT_FOUND");
      }
      const lib = await import(
        pathToFileURL(resolve("apps/api/editor.ts")).href
      );
      const response = await lib.localEditor(input, project);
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
