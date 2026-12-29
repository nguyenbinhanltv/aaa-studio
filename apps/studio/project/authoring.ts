// These tools operate in the Studio running on this computer. Server access still follows its own policy.
export function localTool(name: "motionEdit" | "actorLook" | "partStudy" | "correctives") {
  const page = globalThis.document?.documentElement?.dataset;
  if (typeof location === "undefined" || !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ||
      page?.hosted !== undefined || page?.shared !== undefined) return false;
  const value = new URLSearchParams(location.search).get(name);
  return name === "partStudy" ? value === "1" : value !== "0";
}
