import type { Plugin, Connect } from "vite";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fromStudio } from "./vite-local-guard";
import type { StudioRegistry } from "./project-packages";

// The project routes of the local Vite server. Every decision comes from the one registry (apps/api/registry.ts), the
// same the local API, the avatar routes and the tool routes ask, so they cannot disagree:
//   GET  /__studio/projects                 the local editor projects [{id,name}] (unchanged shape)
//   POST /__studio/projects                 create an empty local project {name} -> {id,name}
//   GET  /__studio/projects/<id>            the registry's decision on <id>: {id,status,kind,editable,capabilities,code,message}
//   GET  /__studio/registry                 every project known here, with its decision
//   GET|POST /__studio/projects/<id>/editor the project's working document (installed or local projects only)
export function projectEditor(registry: StudioRegistry): Plugin {
  const handler: Connect.NextHandleFunction = async (req, res, next) => {
    const path = (req.url ?? "").split("?")[0];
    const match = /^\/__studio\/projects(?:\/([^/]+)(\/editor)?)?$/.exec(path);
    if (!match && path !== "/__studio/registry") return next();
    const project = match?.[1];
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    const fail = (status: number, code: string, message?: string) => {
      res.statusCode = status;
      res.end(JSON.stringify(message ? { code, message } : { code }));
    };
    if (!fromStudio(req) || req.headers["x-studio"] !== "1")
      return fail(403, "FORBIDDEN");
    if (req.method !== "GET" && req.method !== "POST")
      return fail(405, "BAD_METHOD");
    try {
      if (path === "/__studio/registry") {
        if (req.method !== "GET") return fail(405, "BAD_METHOD");
        res.end(JSON.stringify(await registry.describe()));
        return;
      }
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
      if (!project) {
        const dir = await import(pathToFileURL(resolve("apps/api/projects.ts")).href);
        res.end(JSON.stringify(req.method === "GET" ? dir.listProjects() : await dir.createProject(input)));
        return;
      }
      const decision = await registry.resolve(project);
      if (!match![2]) {
        if (req.method !== "GET") return fail(405, "BAD_METHOD");
        res.statusCode = decision.http;
        res.end(JSON.stringify(decision));
        return;
      }
      if (decision.status !== "available") return fail(decision.http, decision.code, decision.message);
      if (!decision.editable)
        return fail(403, "NOT_EDITABLE", "The project has data only (AAA_PROJECTS) and no Studio workspace to edit it in.");
      const lib = await import(
        pathToFileURL(resolve("apps/api/editor.ts")).href
      );
      const response = await lib.localEditor(input, project);
      res.end(JSON.stringify(response));
    } catch (err) {
      const e = err as Error & { code?: string };
      if (e.message === "STALE_BASE") return fail(412, e.message);
      if (e.code === "PROJECT_NOT_OPEN_IN_API") return fail(503, e.code, e.message);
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
