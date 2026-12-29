// These tools operate in the Studio running on this computer. Server access still follows its own policy.
export function localTool(name: "motionEdit" | "actorLook" | "partStudy" | "correctives") {
  const page = globalThis.document?.documentElement?.dataset;
  if (typeof location === "undefined" || !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ||
      page?.hosted !== undefined || page?.shared !== undefined) return false;
  const options = new URLSearchParams(location.search);
  switch (name) {
    case "partStudy": return options.get("partStudy") === "1";
    case "motionEdit": return options.get("motionEdit") !== "0";
    case "actorLook": return options.get("actorLook") !== "0";
    case "correctives": return options.get("correctives") !== "0";
  }
}
