import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { bundle } from "./build.mjs";
import { gallery } from "./gallery-build.mjs";
export const tabs = [
  [
    "prism",
    "61–70",
    "Bàn phối",
    "HDR, tan biến, mảnh GPU, môi trường, nhiều nhân vật, preset",
  ],
  ["koi", "51–60", "Cẩm Lý", "kiếm, flow map, linh thú, socket, animation"],
  ["trinity", "41–50", "Tam Ấn", "lửa, băng, sét, benchmark"],
  ["wyrm", "31–40", "Long Ấn", "rồng, plasma, vẽ khung, node"],
  ["moon", "21–30", "Nguyệt Môn", "cổng, VAT, ảnh dư, khói, cỏ"],
  ["bloom", "14–20", "Tứ Linh", "nguyên tố, hào quang, vỡ đá"],
  ["tempest", "09–13", "Thiên Lôi", "dòng hạt, sét, khúc xạ"],
  ["brush", "05–08", "Nét chém", "cọ, flipbook, slash, impact"],
  ["lab", "LAB", "Nhật thực", "duel, vòng phép, chiêu cuối"],
  ["arts", "ART", "Lục thức", "bộ chiêu, elemental, vfx"],
  ["gallery", "MIT", "00GameDevs", "atlas, thư viện chiêu thức"],
];
export async function studio() {
  const html = readFileSync(new URL("./studio.html", import.meta.url), "utf8"),
    pages = {};
  const bridge = `<script>
const sizeObserver=new ResizeObserver(()=>parent.postMessage({height:Math.ceil(document.body.getBoundingClientRect().height+36)},'*'))
sizeObserver.observe(document.body)
addEventListener('message',e=>{if(e.source===parent&&e.data==='pause'){const b=document.getElementById('play');if(b?.textContent==='Dừng')b.click()}})
</script>`;
  for (const [id] of tabs)
    pages[id] =
      (id === "gallery" ? await gallery() : await bundle(id)) + bridge;
  return html.replace('"__STUDIO_DATA__"', () =>
    JSON.stringify({ tabs, pages }).replaceAll("<", "\\u003c"),
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url) &&
  process.argv[2]?.endsWith(".html")
)
  writeFileSync(process.argv[2], await studio(), { flag: "wx" });
