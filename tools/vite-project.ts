import type { Plugin, Connect } from "vite";
import type { ServerResponse } from "node:http";
import { tellSaves } from "../apps/api/events.ts";
import { failureOf, refusalOf, type Code } from "../apps/api/faults.ts";
import { openJson } from "../apps/api/json.ts";
import type { HomeOf } from "../apps/api/home.ts";
import { sendKept } from "../apps/api/ranges.ts";
import { api, thisComputer } from "./vite-home";
import { fromStudio } from "./vite-local-guard";
import type { StudioRegistry } from "./project-packages";

// The project routes of the local Vite server. Every decision comes from the one registry (apps/api/registry.ts), the
// same the local API, the avatar routes and the tool routes ask, so they cannot disagree:
//   GET  /__studio/projects                 the local editor projects [{id,name}] (unchanged shape)
//   POST /__studio/projects                 create an empty local project {name} -> {id,name}
//   GET  /__studio/projects/<id>            the registry's decision on <id>: {id,status,kind,editable,capabilities,code,message}
//   GET  /__studio/registry                 every project known here, with its decision
//   GET|POST /__studio/projects/<id>/editor the project's working document (installed or local projects only)
//   POST /__studio/projects/<id>/models     a model's file as it is; the save that follows names it (apps/api/uploads.ts)
//   GET  /__studio/projects/<id>/models/<model>[?rev=<n>]  the file of a saved model or of a finished character
//   GET  /__studio/projects/<id>/events     each save of that document as it happens (apps/api/events.ts)
// A refusal has the status, the sentence and the hint its code has everywhere (apps/api/faults.ts).
// `homeOf`: whose store a request means (apps/api/home.ts).
export function projectEditor(registry: StudioRegistry, homeOf: HomeOf = thisComputer): Plugin {
  const handler: Connect.NextHandleFunction = async (req, res, next) => {
    const [path, query = ""] = (req.url ?? "").split("?");
    const match = /^\/__studio\/projects(?:\/([^/]+)(\/editor|\/events|\/models)?(?:(?<=\/models)\/([^/]+))?)?$/.exec(path);
    if (!match && path !== "/__studio/registry") return next();
    const project = match?.[1];
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    const fail = (code: Code, message = refusalOf(code).message) => {
      const { status, hint } = refusalOf(code);
      res.statusCode = status;
      res.end(JSON.stringify({ code, message, hint }));
    };
    // A page's EventSource sends no header of its own; it only reads.
    const events = match?.[2] === "/events";
    if (!fromStudio(req) || (req.headers["x-studio"] !== "1" && !events))
      return fail("FORBIDDEN");
    if (events && req.method !== "GET") return fail("BAD_METHOD");
    const model = match?.[3];
    const file = match?.[2] === "/models" && !model;
    if (file ? req.method !== "POST" : model && req.method !== "GET") return fail("BAD_METHOD");
    if (req.method !== "GET" && req.method !== "POST")
      return fail("BAD_METHOD");
    const home = homeOf(req);
    try {
      if (path === "/__studio/registry") {
        if (req.method !== "GET") return fail("BAD_METHOD");
        res.end(JSON.stringify(await registry.describe(home)));
        return;
      }
      let input;
      if (req.method === "POST" && !file) {
        if (req.headers["content-type"] !== "application/json")
          return fail("BAD_TYPE");
        const parts: Buffer[] = [];
        let size = 0;
        for await (const part of req) {
          size += part.length;
          if (size > 32 * 1024 ** 2) return fail("BODY_LIMIT");
          parts.push(part);
        }
        input = openJson(Buffer.concat(parts));
      }
      if (!project) {
        res.end(JSON.stringify(await (req.method === "GET" ? home.projects() : home.create(input))));
        return;
      }
      const decision = await registry.resolve(project, home);
      if (!match![2]) {
        if (req.method !== "GET") return fail("BAD_METHOD");
        res.statusCode = decision.http;
        res.end(JSON.stringify(decision));
        return;
      }
      if (decision.status !== "available") return fail(decision.code as Code, decision.message);
      if (!decision.editable)
        return fail("NOT_EDITABLE");
      if (events) return tellSaves(res as ServerResponse, project, home.saves);
      if (file) {
        const { takeModel } = await api("uploads.ts");
        res.end(JSON.stringify(await takeModel(await home.files(), project, req, req.headers["content-length"])));
        return;
      }
      if (model) {
        const rev = new URLSearchParams(query).get("rev");
        if (rev !== null && !/^[1-9]\d{0,8}$/.test(rev)) return fail("BAD_INPUT");
        return await sendKept(req, res as ServerResponse, await home.model(project, model, rev === null ? undefined : Number(rev)), "model/gltf-binary");
      }
      res.end(JSON.stringify(await home.editor(input, project, req.headers["x-studio-by"])));
    } catch (err) {
      if (res.headersSent) return void res.destroy();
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
