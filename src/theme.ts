export const palettes = [
  { name: "Havoc", core: "#ff174a", edge: "#c99aff", light: "#ffedf9" },
  { name: "Glacio", core: "#00bbff", edge: "#62ffeb", light: "#efffff" },
  { name: "Spectro", core: "#ff9116", edge: "#ffe86b", light: "#fff9cc" },
];
export const jade={name:"Aero",core:"#24edba",edge:"#a6ffed",light:"#f5ffff"}
let selected=palettes[0], mode=0
export function attune(n:number){mode=n;theme=n===1?jade:selected}
export let theme = palettes[0];
export function cycle() {
  selected=palettes[(palettes.indexOf(selected)+1)%palettes.length];attune(mode)
}
