import type { Ask } from "../api";
import type { MeshSource, StepId } from "../steps";

export const parts = ["body", "head", "hair", "clothing"] as const;
export const nodes = ["ideation", "preview", ...parts, "fitting", "result"] as const;
export type NodeId = (typeof nodes)[number];
export type Part = (typeof parts)[number];
export const isPart = (id: NodeId): id is Part => parts.some((p) => p === id);
export const meshOf = (id: Part) => id === "hair" || id === "head" ? "head" : "body";
export type Status = "locked" | "ready" | "queued" | "waiting" | "working" | "inactive" | "review" | "rejected" | "paused" | "error" | "overdue" | "stale" | "approved" | "done";
export interface Comparison {
  id: string;
  at: string;
  key: string;
  picture: string;
  decision?: "approved" | "rejected";
  output?: string;
  pictures?: Record<string, { picture: string }>;
  changes?: string[];
  reference?: { slot: string; picture: string };
}
export interface Reference {
  picture: string;
  note: string;
}
export interface Review {
  id: NodeId;
  key: string;
  needs: NodeId[];
  bind: NodeId | null;
  status: Status;
  queued: number;
  ready: boolean;
  approved: boolean;
  lost: boolean;
  submit: boolean;
  approve: boolean;
  reject: boolean;
  comparison?: Comparison;
  previous?: Comparison;
  feedback: { at: string; note: string; picture?: string; returned: boolean }[];
}
export type OpenVersion = (id: string, hash: string, workspace: "character" | "animation", confirm: (version: number) => Promise<boolean>) => Promise<boolean>;
export interface Wizard {
  character: string;
  exists: true;
  revision: string;
  updatedAt: string;
  active: boolean;
  paused: boolean;
  step: StepId;
  finished: boolean;
  reviewedVersion?: number;
  hasAuthor: boolean;
  integrated: boolean;
  source: MeshSource;
  images: number;
  guides: number;
  assembled: boolean;
  candidates: boolean;
  count: number;
  nodes: Record<NodeId, Review>;
  references: Reference[];
  queue: { node: NodeId; at: string }[];
  next: NodeId;
}
export interface WizardApi {
  read(id: string, o?: Ask): Promise<Wizard | { exists: false; active: false; character: string }>;
  change(id: string, body: Record<string, unknown>): Promise<{ ok: true }>;
  upload(id: string, file: Blob): Promise<{ picture: string }>;
  picture(id: string, picture: string): string;
}
