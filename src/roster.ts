import { $ } from './core/dom'
import type {team} from './team'
import './roster.css'
// Rin 0, Qingxiao 1
const NAMES=['Rin','Qingxiao']
/** `photos[i]` is fighter i's portrait, or null when that fighter is not on stage (the game without Rin). */
export function roster(t:ReturnType<typeof team>,photos:(string|null)[],swap:(i:number)=>void){
 const s=t.s
 // One fighter has no one to swap with: the card keeps the portrait and the health, without the key and the Concerto ring.
 const many=photos.filter(Boolean).length>1
 const cards=photos.flatMap((photo,i)=>{
  if(!photo)return []
  const el=document.createElement('button')
  el.className='member';el.dataset.who=String(i);el.onclick=()=>swap(i)
  el.innerHTML='<div><strong>'+NAMES[i]+'</strong><em></em><span><b></b></span></div><figure><img src="'+photo+'" alt=""><i></i></figure>'+(many?'<kbd>'+(i+1)+'</kbd>':'')
  $('roster').append(el)
  return [{i,el,fill:el.querySelector('b')!,badge:el.querySelector('em')!,cd:el.querySelector('i')!,ring:el.querySelector('figure')!}]
 })
 const bars=$('twin').querySelectorAll('i')
 const set=(el:Element,text:string)=>{if(el.textContent!==text)el.textContent=text}
 // cleanup-r1: write only changes. A style or title is written only when its value differs from the last one.
 const last=new WeakMap<Element,Record<string,string>>()
 const put=(el:Element,k:string,v:string)=>{let r=last.get(el);if(!r)last.set(el,r={});if(r[k]===v)return;r[k]=v
  const h=el as HTMLElement;if(k==='title')h.title=v;else if(k==='transform')h.style.transform=v;else h.style.setProperty(k,v)}
 let current=-1
 const skill=$('abilities').querySelectorAll('button')
 return ()=>{
   const q=s.active===1
   if(current!==s.active){
     $('hearts').hidden=!q;$('forte').hidden=q;current=s.active
     set($('fighter'),NAMES[s.active]??'')
     skill[2].title=q?'Severing Note':'Eclipse Ring'
     skill[3].title=q?'Ephemeral Transcendence':'Eclipse Strike'
     skill[4].title=q?'Thiên Sương Vạn Kiếm':'Blood Eclipse'
   }
   const status=[]
   if(s.aura>0)status.push('Aero Aura '+Math.ceil(s.aura)+'s')
   if(s.clarity>0)status.push("Heaven's Clarity "+Math.ceil(s.clarity)+'s')
   if(s.erosion)status.push('Erosion ×'+s.erosion)
   set($('teamAura'),status.join('  ·  '))
   if(q){
      set($('qin'),'Qin Heart  '+s.heart)
      set($('cadence'),s.cadence+'  Sword Cadence')
      set($('stance'),s.trans?s.steps>=4?'Heaven’s Reckoning  ·  F':'Transcendence   '+s.steps+' / 4':s.form+'  ·  '+(s.flight?'Sword Flight':t.ascendant?'Ascendant':'Formless Heart Sword'))
      set($('power'),'STA  '+Math.floor(s.sta)+'     ·     Energy  '+s.energy+' / 125')
      $('flight').hidden=!s.flight
      if(s.flight){set($('flight'),'Flight Qi   '+Math.ceil(s.qi));put($('flight'),'--qi',s.qi+'%')} // cleanup-r1: flight
      put(bars[0],'transform','scaleX('+s.heart/100+')');put(bars[1],'transform','scaleX('+s.cadence/100+')')
   }
   for(const c of cards){
      const i=c.i,m=t.members[i]
      c.el.classList.toggle('active',s.active===i)
      c.el.classList.toggle('full',many&&m.concerto===100)
      put(c.ring,'--concerto',(many?m.concerto:0)+'%') // cleanup-r1: cards
      put(c.el,'title',NAMES[i]+' · '+m.hp+' HP'+(many?' · '+m.concerto+' Concerto':''))
      set(c.badge,i===1?s.trans?'Transcendence':'Normal':'Eclipse')
      set(c.cd,s.active!==i&&s.swap>0?s.swap.toFixed(1):'')
      put(c.fill,'transform','scaleX('+m.hp/12000+')') // cleanup-r1: hp bar
   }
 }
}
