export const palettes = [
  { name: "Havoc", core: "#ff174a", edge: "#c99aff", light: "#ffedf9" },
  { name: "Glacio", core: "#00bbff", edge: "#62ffeb", light: "#efffff" },
  { name: "Spectro", core: "#ff9116", edge: "#ffe86b", light: "#fff9cc" },
];
export const jade={name:"Aero",core:"#24edba",edge:"#a6ffed",light:"#f5ffff"}
export const azure={name:"Azure Tempest",core:"#28bcff",edge:"#7eeaff",light:"#ecffff"}
// Kaede (squad index 2, milestone 08): attune(3)
export const crimson={name:"Crimson Harvest",core:"#ff3d5a",edge:"#ff8f84",light:"#fff0ee"}
let selected=palettes[0],mode=0,storm=false
// Rin's own palette is Azure Tempest while `storm` is on (src/dualform.ts), else the selected one.
export function tempest(on:boolean){storm=on;attune(mode)}
export function attune(n:number){mode=n;theme=n===1?jade:n===3?crimson:n===2||(storm&&!n)?azure:selected}
export let theme = palettes[0];
export function cycle() {
  selected=palettes[(palettes.indexOf(selected)+1)%palettes.length];attune(mode)
}
