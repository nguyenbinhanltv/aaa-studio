// The Studio's icons (Studio v2, loop L2): a small subset of Lucide (ISC, LICENSES/lucide.txt) inlined as SVG,
// so no icon font or file is fetched. `inPlace` is drawn here. Each icon strokes with currentColor at 16 px.
// A button that shows only an icon must carry an aria-label (tests/studio-ui.mjs tokens checks it).
const SVG = "http://www.w3.org/2000/svg";

const PATHS = {
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  stepBack: '<line x1="18" x2="18" y1="20" y2="4"/><polygon points="14,20 4,12 14,4"/>',
  stepForward: '<line x1="6" x2="6" y1="4" y2="20"/><polygon points="10,4 20,12 10,20"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  // Drawn for the Studio: a figure's foot pinned on a spot.
  inPlace: '<circle cx="12" cy="5" r="2"/><path d="M12 7v8"/><path d="M8 11h8"/><ellipse cx="12" cy="19" rx="7" ry="2.5"/>',
  rotateCw: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  replay: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  moveHorizontal: '<path d="m18 8 4 4-4 4"/><path d="M2 12h20"/><path d="m6 8-4 4 4 4"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  zoomIn: '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/>',
} as const;

export type IconName = keyof typeof PATHS;

/** A 16 px stroked SVG icon, hidden from assistive tech (the control names itself). */
export function icon(name: IconName): SVGSVGElement {
  const s = document.createElementNS(SVG, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: "16", height: "16", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", class: "st-icon", "data-icon": name }))
    s.setAttribute(k, v);
  s.innerHTML = PATHS[name];
  return s;
}

/** Makes `b` an icon-only button named `label`; writes only when the icon changes, so a per-frame sync writes nothing. */
export function setIcon(b: HTMLElement, name: IconName, label: string) {
  if (b.dataset.icon === name) return;
  b.dataset.icon = name;
  b.setAttribute("aria-label", label);
  b.replaceChildren(icon(name));
}
