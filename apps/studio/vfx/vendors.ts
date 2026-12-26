// The two sources of reference effects: whose they are, their picture sheets, and how a card's effect is loaded. An effect
// of 00GameDevs is a file of its own; Eteru's are presets of one engine, loaded once, when the first of them is tried.
import type * as T from "three";
import { base } from "virtual:vfx-vendor";
import { vendorSource, type Placed, type VendorEntry, type VendorSource } from "./adapters/vendor";
import { eteruSource, type EteruModule, type Preset } from "./adapters/eteru";
import { tweakOf } from "./tweaks";
import { part } from "../ui/chunks";

export type Source = VendorEntry["from"];
/** `site`: how the link to the original page reads. `sheet`: the source's picture sheet and its index. */
export const SOURCES: Record<Source, { name: string; licence: string; site: string; sheet: string; index: string }> = {
  "00gamedevs": { name: "00GameDevs", licence: "MIT · © 2026 00GameDevs", site: "00gamedevs.com", sheet: "00gamedevs.webp", index: "thumbs.json" },
  eteru: { name: "Eteru", licence: "Apache-2.0 · SunneV, Eteru-ThreeJS-VFX", site: "sunnev.github.io", sheet: "eteru.webp", index: "eteru.json" },
};

/** An effect ready to be put in a scene drawn by `gl` (adapters/vendor.ts vendorSource). */
export type Build = (scene: T.Scene, gl: T.WebGLRenderer, camera: T.PerspectiveCamera, redraw: () => void, placed?: Placed) => VendorSource;

let engine: Promise<[EteruModule, Record<string, Preset>]> | null = null;
async function eteru() {
  const at = base + "eteru/";
  // A load that fails is forgotten, so "Try again" asks again.
  engine ??= Promise.all([
    part(() => import(/* @vite-ignore */ at + "effect.mjs") as Promise<EteruModule>)(),
    fetch(at + "presets.json").then((r) => {
      if (!r.ok) throw Error(`presets.json: ${r.status}`);
      return r.json() as Promise<Record<string, Preset>>;
    }),
  ]).catch((e) => {
    engine = null;
    throw e;
  });
  return engine;
}

/** Load the files of an effect; nothing of it is asked for before. */
export async function loadEffect(entry: VendorEntry): Promise<Build> {
  if (entry.from === "eteru") {
    const [module, presets] = await eteru();
    return (...at) => eteruSource(entry, module, presets[entry.preset!], tweakOf(entry.id), ...at);
  }
  const { default: make } = await part(() => import(/* @vite-ignore */ `${base}${entry.from}/${entry.id}.js`) as Promise<{ default: (options: object) => unknown }>)();
  return (...at) => vendorSource(entry, make, ...at);
}
