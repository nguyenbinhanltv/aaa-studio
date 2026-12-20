export const palettes = [
  { name: "Havoc", core: "#ff174a", edge: "#c99aff", light: "#ffedf9" },
  { name: "Glacio", core: "#00bbff", edge: "#62ffeb", light: "#efffff" },
  { name: "Spectro", core: "#ff9116", edge: "#ffe86b", light: "#fff9cc" },
];
export const jade={name:"Aero",core:"#24edba",edge:"#a6ffed",light:"#f5ffff"}
// Studio v3 W7: the three palettes were Rin's (R0); "Bảng màu" (C) went, so the first stays until Qingxiao attunes.
export function attune(n:number){theme=n===1?jade:palettes[0]}
export let theme = palettes[0];
