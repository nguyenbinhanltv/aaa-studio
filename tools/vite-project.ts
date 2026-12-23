import type { Plugin, Connect } from "vite";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { failureOf, refusalOf, type Code } from "../apps/api/faults.ts";
import { fromStudio } from "./vite-local-guard";
import type { StudioRegistry } from "./project-packages";

// The project routes of the local Vite server. Every decision comes from the one registry (apps/api/registry.ts), the
// same the local API, the avatar routes and the tool routes ask, so they cannot disagree:
//   GET  /__studio/projects                 the local editor projects [{id,name}] (unchanged shape)
//   POST /__studio/projects                 create an empty local project {name} -> {id,name}
//   GET  /__studio/projects/<id>            the registry's decision on <id>: {id,status,kind,editable,capabilities,code,message}
//   GET  /__studio/registry                 every project known here, with its decision
//   GET|POST /__studio/projects/<id>/editor the project's working document (installed or local projects only)
// A refusal has the status, the sentence and the hint its code has everywhere (apps/api/faults.ts).
export function projectEditor(registry: StudioRegistry): Plugin {
  const handler: Connect.NextHandleFunction = async (req, res, next) => {
    const path = (req.url ?? "").split("?")[0];
    const match = /^\/__studio\/projects(?:\/([^/]+)(\/editor)?)?$/.exec(path);
    if (!match && path !== "/__studio/registry") return next();
    const project = match?.[1];
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    const fail = (code: Code, message = refusalOf(code).message) => {
      const { status, hint } = refusalOf(code);
      res.statusCode = status;
      res.end(JSON.stringify({ code, message, hint }));
    };
    if (!fromStudio(req) || req.headers["x-studio"] !== "1")
      return fail("FORBIDDEN");
    if (req.method !== "GET" && req.method !== "POST")
      return fail("BAD_METHOD");
    try {
      if (path === "/__studio/registry") {
        if (req.method !== "GET") return fail("BAD_METHOD");
        res.end(JSON.stringify(await registry.describe()));
        return;
      }
      let input;
      if (req.method === "POST") {
        if (req.headers["content-type"] !== "application/json")
          return fail("BAD_TYPE");
        const parts: Buffer[] = [];
        let size = 0;
        for await (const part of req) {
          size += part.length;
          if (size > 32 * 1024 ** 2) return fail("BODY_LIMIT");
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
        if (req.method !== "GET") return fail("BAD_METHOD");
        res.statusCode = decision.http;
        res.end(JSON.stringify(decision));
        return;
      }
      if (decision.status !== "available") return fail(decision.code as Code, decision.message);
      if (!decision.editable)
        return fail("NOT_EDITABLE");
      const lib = await import(
        pathToFileURL(resolve("apps/api/editor.ts")).href
      );
      const response = await lib.localEditor(input, project, req.headers["x-studio-by"]);
      res.end(JSON.stringify(response));
    } catch (err) {
      const f = failureOf(err);
      fail(f?.code ?? "STORE_UNAVAILABLE", f?.message);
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
