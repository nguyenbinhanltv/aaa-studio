/** The SHA-256 of a file, in hexadecimal; empty on a page that the browser gives no such thing (http from another computer). */
export async function sha256(bytes: ArrayBuffer | Uint8Array) {
  if (!crypto.subtle) return "";
  const is = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(is)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
