// Read and answer studio notes from the command line.
//   node tools/studio-note.mjs list [status]
//   node tools/studio-note.mjs set <id> <new|working|fixed|done|reopened> ["what changed, where"]
//   --project <id> (or AAA_PROJECT) picks the project, as in every tool (tools/project-cli.mjs).
import { load, save, STATUS } from "./studio-notes-core.mjs";
import { orExit, projectArg } from "./project-cli.mjs";

const { id: picked, rest: argv } = orExit(() => projectArg());
if (picked) process.env.AAA_PROJECT = picked;
const [cmd, id, status, ...rest] = argv;
const notes = load();
if (cmd === "list" || !cmd) {
  for (const n of notes)
    if (!id || n.status === id)
      console.log(`${n.id}  [${STATUS[n.status] ?? n.status}]  ${n.itemName}${n.clip ? " · " + n.clip : ""}\n    ${String(n.text).replace(/\n/g, "\n    ")}`);
} else if (cmd === "set") {
  const n = notes.find((x) => x.id === id);
  if (!n || !(status in STATUS)) {
    console.error("usage: set <id> <" + Object.keys(STATUS).join("|") + "> [reply]");
    process.exit(1);
  }
  const now = new Date().toISOString(),
    reply = rest.join(" ").trim();
  n.status = status;
  n.updated = now;
  if (reply) n.reply = reply;
  n.history = [...(n.history ?? []), { at: now, status, text: reply || undefined, by: "agent" }];
  save(notes);
  console.log(`${n.id} -> ${STATUS[status]}`);
} else {
  console.error("usage: list [status] | set <id> <status> [reply]");
  process.exit(1);
}
