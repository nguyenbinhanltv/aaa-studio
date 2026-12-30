import { activeProject } from "./storage";
import { shared } from "./shared";

let teamProject: string | undefined;
export function allowTeam(project: string, allowed: boolean) {
  teamProject = allowed ? project : undefined;
}
export const teamAvailable = () => !!teamProject && teamProject === activeProject() && shared() !== "look";
export const asksTeam = () => typeof location !== "undefined" && new URLSearchParams(location.search).get("motionEdit") === "team";
export const teamEditing = () => teamAvailable() && asksTeam();

// These tools operate in the Studio running on this computer. Server access still follows its own policy.
export function localAuthoring() {
  const page = globalThis.document?.documentElement?.dataset;
  if (typeof location === "undefined" || !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ||
      page?.hosted !== undefined || page?.shared !== undefined) return false;
  return true;
}
export function localTool(name: "motionEdit" | "actorLook" | "partStudy" | "correctives" | "materialCompare" | "motionStats") {
  if (!localAuthoring()) return false;
  const options = new URLSearchParams(location.search);
  switch (name) {
    case "materialCompare": return options.get("materialCompare") === "1" && options.get("actorLook") !== "0";
    case "motionStats": return options.get("motionStats") === "1";
    case "partStudy": return options.get("partStudy") === "1";
    case "motionEdit": return !asksTeam() && options.get("motionEdit") !== "0";
    case "actorLook": return options.get("actorLook") !== "0";
    case "correctives": return options.get("correctives") !== "0";
  }
}
