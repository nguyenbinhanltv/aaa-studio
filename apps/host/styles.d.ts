/** A style sheet as text: esbuild's loader (tools/host-image.mjs). */
declare module '*.css' {
  const text: string
  export default text
}
