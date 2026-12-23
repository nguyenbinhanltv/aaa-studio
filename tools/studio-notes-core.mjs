// Studio notes storage, shared by the Vite plugin (tools/vite-studio-notes.ts)
// and the command line (tools/studio-note.mjs). Notes live in the project's private folder,
// AAA_HOME/projects/<id>/annotations (the legacy package: $STUDIO_NOTES_DIR when set): notes.json, notes.md, shots/.
import { homedir } from "node:os";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { cliProject, orExit } from "./project-cli.mjs";

const home = process.env.AAA_HOME || resolve(process.env.LOCALAPPDATA || homedir(), "AAAStudio", "local");
export const STATUS = {
  new: "Mới",
  working: "Đang sửa",
  fixed: "Đã sửa, chờ bạn xem",
  done: "Xong",
  reopened: "Mở lại",
};

// Where a note was taken, in the words of its card (whereText() in apps/studio/notes.ts); the code stands beside each name,
// because the files and commands know the thing by its code. The palette stays in notes.json: a project has one.
const STAGE = { studio: "Sân chung: Sáng", "neutral-grid:dark": "Sân chung: Tối" };
const roomOf = (n) => (n.state?.room ?? n.vfx?.room)?.id;
const named = (name, code) => (name ? `${name} (${code})` : code);

export function markdown(notes) {
  const lines = [
    "# Ghi chú từ studio",
    "",
    "Viết từ `/studio`; file này tự sinh lại mỗi lần ghi chú đổi. Dữ liệu đầy đủ: `notes.json`.",
    "Đổi trạng thái: `node tools/studio-note.mjs set <mã> fixed \"đã đổi gì, ở file nào\"`.",
    "",
  ];
  const groups = new Map();
  for (const n of notes) {
    // A test room's note is the room's, not the item's chosen before.
    const key = roomOf(n) ? "Phòng thử `" + roomOf(n) + "`" : n.itemName || n.item;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(n);
  }
  for (const [name, list] of groups) {
    lines.push("## " + name, "");
    for (const n of list) {
      const where = [
        n.clip && named(n.clipName, "clip `" + n.clip + "`"),
        typeof n.t === "number" && n.t.toFixed(2) + " s",
        typeof n.frame === "number" && `frame ${n.frame} (${n.fps ?? 30} fps)`, // the clip's own rate since Studio v2 L5; 30 before
        typeof n.speed === "number" && n.speed !== 1 && n.speed + "x",
        n.backdrop && named(STAGE[n.backdrop], "nền `" + n.backdrop + "`"),
      ]
        .filter(Boolean)
        .join(" · ");
      lines.push(`### ${n.id} · ${STATUS[n.status] ?? n.status}`, "");
      lines.push(String(n.text).trim(), "");
      if (where) lines.push("- Ở đâu: " + where);
      if (n.shot) lines.push(`- Ảnh: [${n.shot}](${n.shot})`);
      lines.push("- Ghi lúc: " + String(n.created).replace("T", " ").slice(0, 19));
      if (n.reply) lines.push("- Đã sửa: " + n.reply);
      lines.push("");
    }
  }
  return lines.join("\n");
}

export function notesStore(id, legacy = false) {
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(id)) throw Error("Invalid project");
  const DIR = resolve((legacy && process.env.STUDIO_NOTES_DIR) || resolve(home, "projects", id, "annotations"));
  const SHOTS = resolve(DIR, "shots");
  const JSON_FILE = resolve(DIR, "notes.json");
  const MD_FILE = resolve(DIR, "notes.md");

  function load() {
    if (!existsSync(JSON_FILE)) return [];
    const notes = JSON.parse(readFileSync(JSON_FILE, "utf-8"));
    if (!Array.isArray(notes)) throw new Error("Invalid annotations");
    return notes;
  }

  function save(notes) {
    mkdirSync(SHOTS, { recursive: true });
    writeFileSync(JSON_FILE, JSON.stringify(notes, null, 2));
    writeFileSync(MD_FILE, markdown(notes));
  }
  return { DIR, SHOTS, load, save };
}

// The command line's project: --project <id> or AAA_PROJECT, an installed package or a local project (tools/project-cli.mjs).
// With neither, the legacy package, as before projects; the command says on stderr which project it read.
let cli;
function cliStore() {
  if (!cli) {
    const p = orExit(() => cliProject({ tool: "studio-note", fallback: "legacy", local: true }));
    cli = notesStore(p.id, p.package?.legacy === true);
  }
  return cli;
}
export const load = () => cliStore().load();
export const save = (notes) => cliStore().save(notes);
