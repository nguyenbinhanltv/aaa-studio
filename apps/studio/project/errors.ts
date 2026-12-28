// U4.5: why the project's store refused or did not answer, in words. One table for every place that reads or saves the
// working document: Tài nguyên (panel.ts), the levels of the Thư viện SFX and the page as it opens. The codes are those
// of apps/api/editor.ts, db.ts, server.ts and the Vite bridge (tools/vite-project.ts), and NO_ANSWER and SLOW_ANSWER of
// session.ts request(). A code nobody listed is logged for the report and never shown as it is; an answer from the store
// is never called a lost connection.
import { t } from "../lang";
import { onlyLook, ownerName, shared } from "./shared";
const WORDS: Record<string, string> = {
  NO_ANSWER: t("The project store does not answer yet. Check the service that runs it and try again."),
  SLOW_ANSWER: t("The project store has not answered for 30 seconds. The data may be large or the server busy; try again."),
  STALE_BASE: t("The project keeps being saved in another window, so it could not be joined. Try saving again."),
  SAVE_STOPPED: t("Not saved. Your changes are still here."),
  PROFILE_CONFLICT: t("This project's id belongs to another profile. Check the project store."),
  PROJECT_CONFLICT: t("The data in the store is not a document of the Studio. Check the project store; the project was not overwritten."),
  WRONG_PROJECT: t("The store returned another project's data. Reload the page and try again."),
  UNKNOWN_MODEL: t("A model in the list is no longer in the store. Close the panel, open it again, then save."),
  BAD_MODEL: t("The file of a model in the store cannot be read. The project keeps the copy saved before."),
  BAD_VIDEO: t("The file is neither a video (MP4, WebM) nor a picture (PNG, JPEG, WebP) that the browser can show. Save it as one of those and try again."),
  REFERENCES_FULL: t("This project keeps a video or a picture with 500 clips already. Remove one from another clip first."),
  NOT_FOUND: t("This model is not in the store. Another window may have just deleted it."),
  MODEL_IN_USE: t("The project uses this model again, or a package or a note needs it. Nothing was deleted."),
  MODEL_IN_BACKUP: t("A backup of this project needs this model. Nothing was deleted."),
  RIGHTS_INCOMPLETE: t("A model that may be shared needs the name of its maker and its licence."),
  RIGHTS_FORBIDDEN: t("The terms inside the model's file do not allow sharing it."),
  RIGHTS_STALE: t("The model's file has changed in another window, so what you wrote about its rights was left out. Look at the new file, then save again."),
  CHECKSUM_FAILED: t("A file in the store is damaged (its checksum is wrong). Restore the store from a backup and try again."),
  INVALID_GLB: t("The GLB or VRM file is not valid."),
  EXTERNAL_URI: t("A model must hold all its data in one file."),
  JSON_LIMIT: t("The data is too complex for the Studio to open."),
  DISK_FULL: t("The disk is full."),
  BODY_LIMIT: t("The data is over the limit for one save."),
  BACKUP_FAILED: t("The backup failed. The project is unchanged."),
  NO_BACKUP: t("This save is not kept any more. Choose another one."),
  BAD_INPUT: t("The store refused the data because a part of it has the wrong form. The project keeps the copy saved before."),
  EXTENSION_LIMIT: t("A tool's data is over its limit. The project keeps the copy saved before."),
  BAD_EXTENSION: t("A tool's data is not valid. The project keeps the copy saved before."),
  EXTENSION_CONFLICT: t("A tool's data is not valid. The project keeps the copy saved before."),
  STORE_UNAVAILABLE: t("The project store answers but cannot open its data. Check the disk and the store's folder, then try again."),
  WRITER_BUSY: t("Another program is using the project store. Wait a moment and try again."),
  BUSY: t("Another program is using the project store. Wait a moment and try again."),
  PROJECT_NOT_OPEN_IN_API: t("The running service has not opened this project. Restart it and try again."),
  UNAUTHORIZED: t("The service refused the session key. Restart it and try again."),
  FORBIDDEN: t("This page may not read the store. Open the Studio from its own address."),
  NOT_EDITABLE: t("The project has data only and no Studio workspace."),
  CHANGED_SINCE: t("This was changed again since, so there is nothing left to undo."),
  ALREADY_UNDONE: t("This is undone already."),
  NEWER_PART: t("A newer Studio saved a tool's data, and this one cannot undo changes in it. Update the Studio."),
  SIGN_IN: t("You are signed out. Open the Studio again in another tab and sign in; then try again here."),
  PLAN_STORAGE: t("Your account's storage is full, so nothing was saved. Delete models for good, or characters you do not need."),
  PLAN_PROJECTS: t("You have as many projects as your plan allows."),
  PLAN_CHARACTERS: t("You have as many characters in the workshop as your plan allows. Delete one first."),
  PLAN_FILE: t("The file is larger than your plan allows."),
  PLAN_TODAY: t("You have sent as much today as your account may in a day. Go on tomorrow; what was saved stays."),
  PROJECT_NOT_FOUND: t("This project is not here, or it is not shared with you any more."),
  LOOK_ONLY: t("This project is shared with you to look at, so nothing was saved."),
  OWNER_ONLY: t("Only the owner of this project can do this. Nothing was changed."),
  LINK_BUSY: t("So much was read through this link today that it rests until tomorrow."),
  NO_STUDIO: t("Open the project in the Studio to see the model."),
}

/** In a project of somebody else it is their account that is full, and their link that ended. */
function guestWords(code = ""): string | undefined {
  const owner = ownerName();
  if (code === "SIGN_IN" && onlyLook()) return t("The link to this project does not work any more. Ask {owner} for a new one.", { owner });
  if (["PLAN_STORAGE", "PLAN_CHARACTERS", "PLAN_FILE", "PLAN_TODAY"].includes(code)) return t("Nothing was saved: {owner}’s account has no room for this. Ask {owner} to make some.", { owner });
}

/** `otherwise`: what to say of an error that is not the store's (a model file that does not read). */
export function projectErrorWords(error: unknown, otherwise = t("The project store reported an unknown error. Try again; if it stays, see the Console (F12) for details.")): string {
  const e = error as { name?: string; message?: string }
  if (e.message && Object.hasOwn(WORDS, e.message)) return (shared() && guestWords(e.message)) || WORDS[e.message]
  if (e.name === 'QuotaExceededError') return t("The browser has no storage left, so the project's data did not arrive. Delete some site data and try again.")
  console.error('project', error)
  return otherwise
}
