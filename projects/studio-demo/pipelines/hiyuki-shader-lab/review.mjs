// Build a portable review from a completed lab run (run.mjs). No rig or upstream code embedded.
//   node projects/studio-demo/pipelines/hiyuki-shader-lab/review.mjs <output folder>
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
const folder=process.argv[2]
const read=file=>readFileSync(join(folder,file))
const info=JSON.parse(read('manifest.json'))
const stats=existsSync(join(folder,'stats.json'))?JSON.parse(read('stats.json')):[]
const frames={}
for(const [id,[hit,begin,end]] of Object.entries(info.cases)){
  const add=(key,name)=>{frames[id+key]='data:image/jpeg;base64,'+read(id+'-'+name+'.jpg').toString('base64')}
  for(const name of ['off','q0','q1','q2','orbit','debug1','debug2','debug3','debug4'])add(name,name)
  for(let f=hit+begin;f<=hit+end;f++)add(f,'frame-'+f)
}
const data=JSON.stringify({info,stats,frames}).replaceAll('<','\\u003c')
writeFileSync(join(folder,'HIYUKI-Shaders.html'),`<!doctype html>
<html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>HIYUKI · Năm thử nghiệm shader</title>
<style>
*{box-sizing:border-box}
body{max-width:1500px;margin:0 auto;background:#070f20;color:#e4eafa;font:15px/1.55 "Segoe UI",sans-serif;padding:28px 4vw 40px;font-variant-numeric:tabular-nums}
h1,h2,p{margin:0}h1{font-weight:550;font-size:clamp(28px,3vw,42px);letter-spacing:-.04em}
h2{font-size:24px;letter-spacing:-.03em}small{font:12px/1.6 Consolas,monospace;color:#96b3de;letter-spacing:.06em}
i{font-style:normal;color:#70efe0}header,nav,.row,.time,footer{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
header,.row,footer{justify-content:space-between}
button{font:inherit;font-weight:500;background:#14213a;color:#c5d3ec;border:1px solid #304461;padding:7px 12px;border-radius:7px;cursor:pointer}
button:hover,button[aria-pressed=true]{background:#8ce4dc;color:#031930;border-color:#8ce4dc}button:focus-visible{outline:3px solid white}
button:disabled{opacity:.5}#effects{margin:24px 0 18px}#effects button{flex:1;text-align:left;min-width:135px;padding:10px 15px}
main{display:grid;grid-template-columns:minmax(0,2.3fr) minmax(300px,1fr);gap:20px}
article,aside{background:#0e1a30;border:1px solid #223650;border-radius:14px;overflow:hidden}
aside{padding:22px}#hero{position:relative;aspect-ratio:16/9;background:#020b1c}
img{display:block;width:100%;position:absolute;inset:0}#cut{clip-path:inset(0 50% 0 0)}
#rule{position:absolute;top:0;height:100%;width:2px;background:#8be2e4;left:50%}
#tag{position:absolute;top:12px;left:14px;background:#071324cb;padding:4px 9px;border-radius:4px;font:13px Consolas,monospace;letter-spacing:.05em}
.pad{padding:16px 18px}.time{margin-bottom:12px}.time button{min-width:100px}input{flex:1;min-width:75px;accent-color:#70e3d7}
p{color:#c0cfe6;margin:10px 0 14px}table{border-collapse:collapse;width:100%;text-align:right;margin:12px 0 14px}
td,th{padding:7px 3px;border-bottom:1px solid #263956}th{font-size:13px;font-weight:500;color:#8da6ca}td:first-child,th:first-child{text-align:left}tr:last-child td{color:#8be2e4}
#switches button,#debug button{font-size:14px;padding:6px 11px}
#debug{margin-top:10px}#detail{padding-top:13px;border-top:1px solid #243756;margin-top:16px}
#bar{display:flex;gap:10px;margin-bottom:12px}#bar[hidden]{display:none}footer{padding-top:18px;color:#90aacd;font-size:13px}
#note{font-size:13px;margin-bottom:0}a{color:#87dce5}
@media(max-width:1000px){main{grid-template-columns:1fr}#effects{gap:6px}#effects button{min-width:110px;font-size:14px;padding:8px}.pad{padding:12px}body{padding:18px 3vw}.time{gap:6px}.time button{min-width:auto}}
</style>
<header><div><small><i>AAA STUDIO</i> &nbsp; / &nbsp; HIYUKI &nbsp; / &nbsp; R1</small><h1>Thử nghiệm hiệu ứng băng</h1></div>
<small>THREE.JS &nbsp; · &nbsp; WEBGL2 &nbsp; · &nbsp; 60 FPS GỐC</small></header>
<nav id="effects" aria-label="Hiệu ứng"></nav>
<main><article><div id="hero"><img id="image" alt="HIYUKI và hiệu ứng đang chọn"><img id="cut" alt="Cùng tư thế khi tắt hiệu ứng" hidden><div id="rule" hidden></div><span id="tag"></span></div>
<div class="pad"><div class="time"><button id="play">Phát ×0,25</button><input aria-label="Khung High" type="range" id="scrub"><output id="stamp"></output></div>
<div id="bar" hidden><span>Tắt</span><input aria-label="So sánh trái phải" id="split" type="range" value="50"><span>High</span></div>
<nav id="switches" aria-label="Chất lượng"></nav>
<nav id="debug" aria-label="Lớp kiểm tra"></nav>
<p id="note">Tua và phát chuỗi High ở ¼ tốc độ. Các nút so sánh trở về cùng khung mẫu. Hình ảnh đã được kết xuất sẵn.</p></div></article>
<aside><small id="marker"></small><h2 id="title"></h2><p id="explain"></p>
<small>GPU TOÀN CẢNH &nbsp; / &nbsp; ms</small><table><thead><tr><th>Mức</th><th>Trung vị</th><th>p95</th><th>Lệnh vẽ</th></tr></thead><tbody id="timings"></tbody></table>
<p id="bench"></p><small id="hardware"></small>
<div id="detail"><small>ĐIỂM CẦN XEM</small><p id="tip"></p></div></aside></main>
<footer><span>Cảnh thử riêng · Giữ nguyên chuyển động Lôi Giáng · Không có âm thanh</span>
<a href="https://github.com/gokayfem/shader-skills">Shader Skills / MIT ↗</a></footer>
<script>
const {info,stats,frames}=${data}
const list={
 trail:['Vệt kiếm','Frost Blade Trail','Dải sáng bám vào mũi kiếm cong. Đường Bézier tạo sợi sáng nhỏ bên trong vệt chém.','So F91–93 với góc thứ hai. Theo dõi mũi kiếm và cạnh sáng khi đổi hướng.'],
 crystal:['Băng nứt','Crystal Fracture','Mười một tinh thể mọc tại điểm đánh trúng. Mức High thêm vân Voronoi, phản sáng trên mặt tinh thể và khúc xạ.','So đường nứt với mép tinh thể. Đây là bài thử bề mặt và tăng trưởng, chưa mô phỏng các mảnh băng văng ra.'],
 dissolve:['Tan băng','Frost Dissolve','Nhiễu nhiều lớp làm thay đổi đường tan trên lớp vỏ băng. Tọa độ bám vật thể khi đổi góc máy.','Quan sát chỗ lưỡi kiếm đi vào lớp vỏ. Chỉ vật thể thử bị hòa tan, nhân vật giữ nguyên.'],
 vortex:['Lốc xoáy','Cryo Vortex','Tính mật độ trong một thể tích hữu hạn. Low lấy 8 mẫu, Medium 16 và High 24. Hai mức cao thêm dòng xoáy.','Để ý khuôn mặt và tay cầm kiếm. Lớp sương trước mặt đã giảm sáng để giữ rõ tư thế.'],
 impact:['Xung kích','Frozen Impact','Sóng tròn nở trên mặt sàn từ điểm chạm. Mức High bổ sung tia nhỏ và biến dạng ảnh nền có kiểm tra độ sâu.','Tâm sóng đứng yên sau F231 dù kiếm tiếp tục di chuyển. Kiểm tra cả hình dạng vòng trên góc thứ hai.']
}
const $=id=>document.getElementById(id), put=(id,v)=>$(id).textContent=v
let id,frame,mode,timer
const labels={off:'Tắt',q0:'Low',q1:'Medium',q2:'High',compare:'So sánh',orbit:'Góc 2',debug1:'Trường',debug2:'Mặt nạ',debug3:'Pháp tuyến',debug4:'Ánh sáng'}
function buttons(target,entries,click){
  for(const [key,label] of Object.entries(entries)){
    const b=document.createElement('button')
    b.textContent=label;b.dataset.key=key;b.onclick=()=>click(key);$(target).append(b)
  }
}
function stop(){clearInterval(timer);timer=null;put('play','Phát ×0,25')}
function draw(){
  const compare=mode==='compare'
  $('hero').querySelector('#cut').hidden=!compare
  $('cut').style.display=compare?'block':'none'
  $('rule').hidden=$('bar').hidden=!compare
  $('image').src=frames[id+(compare?'q2':mode==='sequence'?frame:mode)]
  if(compare)$('cut').src=frames[id+'off']
  $('scrub').value=frame
  put('stamp','F'+frame+' / '+$('scrub').max)
  put('tag',mode==='sequence'?'HIGH  ·  F'+frame:labels[mode]+'  ·  F'+frame)
  for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',b.dataset.key===id||b.dataset.key===(mode==='sequence'?'q2':mode))
}
function still(key){stop();mode=key;frame=info.cases[id][3];draw()}
function load(k){
  id=k
  const [hit,start,end,f]=info.cases[id],data=list[id]
  $('scrub').min=hit+start;$('scrub').max=hit+end
  put('marker','MỐC F'+hit+'   /   KHUNG MẪU F'+f)
  put('title',data[1]);put('explain',data[2]);put('tip',data[3])
  const rows=stats.filter(x=>x.id===id)
  const full=rows.length===4&&rows.every(x=>x.gpu?.n===x.wall?.n&&x.gpu?.n>0)
  $('timings').replaceChildren()
  const num=v=>v.toFixed(3).replace('.',',')
  for(const r of rows){
    const tr=document.createElement('tr')
    for(const v of [['Tắt','Low','Medium','High'][r.tier+1],full?num(r.gpu.median):'—',full?num(r.gpu.p95):'—',r.calls]){
      const td=document.createElement('td');td.textContent=v;tr.append(td)
    }
    $('timings').append(tr)
  }
  put('bench',full?rows[0].gpu.n+' mẫu mỗi mức, gồm nhân vật, hiệu ứng và ghép ảnh. Đây là phép đo ngoại tuyến.':'Chưa có đủ mẫu GPU hợp lệ.')
  put('hardware',info.width+' × '+info.height+' · '+info.renderer)
  still('q2')
}
buttons('effects',Object.fromEntries(Object.entries(list).map(([k,v],i)=>[k,'0'+(i+1)+'   '+v[0]])),load)
buttons('switches',Object.fromEntries(Object.entries(labels).slice(0,6)),still)
buttons('debug',Object.fromEntries(Object.entries(labels).slice(6)),still)
$('split').oninput=()=>{$('rule').style.left=$('split').value+'%';$('cut').style.clipPath='inset(0 '+(100-$('split').value)+'% 0 0)'}
$('scrub').oninput=()=>{stop();mode='sequence';frame=+$('scrub').value;draw()}
$('play').onclick=()=>{
 if(timer){stop();return}
 mode='sequence';frame=+$('scrub').min;draw();put('play','Tạm dừng')
 timer=setInterval(()=>{frame=frame>=+$('scrub').max?+$('scrub').min:frame+1;draw()},1000/15)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
load('trail')
</script></html>`,{flag:'wx'})
