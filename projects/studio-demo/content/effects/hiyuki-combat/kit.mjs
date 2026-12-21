// All times in local 60 Hz ticks. Forward is +Z. Character left is +X.
export const kit = {}
function move(id,label,n,z=0,hit=null,trail=null,dodge=null,next={},x=0,range=null){
  kit[id]={id,label,n,z,x,hit,trail,dodge,next,range}
}
move('G','Thủ kiếm',120)
move('A1','Quét ngang',42,.22,16,[12,18],28,{A2:24},0,1.25)
move('A2','Vớt ngược',40,.1,13,[9,15],27,{A3:23,H1:23},0,1.05)
move('A3','Chém hạ gối',66,.08,25,[20,28],50,{},0,.95)
move('H1','Bổ trọng kiếm',78,.15,40,[35,43],59,{},0,1.1)
move('EL','Lách trái',32,0,null,null,null,{A1:24},.55)
move('ER','Lách phải',32,0,null,null,null,{A1:24},-.55)
move('EB','Lùi tránh',38,-.72,null,null,null,{S1:30})
move('D1','Gạt kiếm',34,0,null,null,null,{C1:17},0,.9)
move('C1','Phản một tay',46,.20,15,[10,18],34,{},0,1.10)
move('S1','Xoay áp sát',52,.68,24,[18,27],40,{S2:35},0,1.75)
move('S2','Bổ chéo',60,.12,26,[21,29],46,{},0,1.1)
move('J1','Bật bổ',68,.55,40,[35,42],58,{J2:52},0,1.65)
move('J2','Bật trả',58,.1,30,[24,32],48,{},0,1.08)
move('IN','Tuốt kiếm',70)
move('OUT','Tra kiếm',84)
export const dodges=['EL','ER','EB']
export const openers=['A1','H1','D1','S1','J1',...dodges,'OUT']
export function gate(id,to,parry=true){
  const m=kit[id]
  if(id==='G' && openers.includes(to))return 0
  if(id==='D1'&&!parry)return null
  return dodges.includes(to)?m.dodge:m.next[to]??null
}
export function request(id,to,f,parry=true){
  const at=gate(id,to,parry)
  if(at===null)return null
  if(!at)return f
  return f>=at-6 && f<=at+3 ? Math.max(at,f):null
}
export const sequences=[
 ['Tam liên','A1 A2 A3'],
 ['Nhánh nặng','A1 A2 H1'],
 ['Gạt và phản','D1 C1'],
 ['Rút tầm và truy kích','EB S1 S2'],
 ['Song kích trên không','J1 J2'],
 ['Lách trái và đánh trả','EL A1 A2 A3'],
 ['Cắt chuỗi để né','A1 ER A1 A2 EB S1 S2'],
 ['Bài diễn liên hoàn','IN G A1 A2 A3 ER D1 C1 EB S1 S2 EL A1 A2 H1 J1 J2 OUT']
]
export function score(ids){
  const names=ids.split(' ')
  let start=0,x=0,z=0
  return names.map((id,i)=>{
    const m=kit[id],next=names[i+1]
    const end=id==='G'&&next?36:gate(id,next)??m.n
    const row={...m,end,start,x0:x,z0:z}
    start+=end;x+=m.x;z+=m.z
    return row
  })
}
