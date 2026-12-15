import { $ } from './ui'
import type {team} from './team'
import './roster.css'
// Rin 0, Qingxiao 1, Kaede 2 (milestone 08: her slot is locked until `ready` says she plays)
const NAMES=['Rin','Qingxiao','Kaede']
export function roster(t:ReturnType<typeof team>,photos:string[],swap:(i:number)=>void,rinManifest:()=>boolean=()=>false,ready:(i:number)=>boolean=()=>true){
 const s=t.s
 const cards=photos.map((photo,i)=>{
  const el=document.createElement('button')
  el.className='member';el.onclick=()=>swap(i)
  el.innerHTML='<div><strong>'+NAMES[i]+'</strong><em></em><span><b></b></span></div><figure><img src="'+photo+'" alt=""><i></i></figure><kbd>'+(i+1)+'</kbd>'
  // live portraits come from WebGL upside down (the CSS flips them back); a file is the right way up
  if(!photo.startsWith('data:'))el.querySelector('img')!.style.transform='none'
  $('roster').append(el)
  return {el,fill:el.querySelector('b')!,badge:el.querySelector('em')!,cd:el.querySelector('i')!,ring:el.querySelector('figure')!}
 })
 const bars=$('twin').querySelectorAll('i')
 const set=(el:Element,text:string)=>{if(el.textContent!==text)el.textContent=text}
 let current=-1
 const skill=$('abilities').querySelectorAll('button')
 return ()=>{
   const q=s.active===1
   if(current!==s.active){
     $('hearts').hidden=!q;$('forte').hidden=q;current=s.active
     set($('fighter'),NAMES[s.active]??'')
     const k=s.active===2
     skill[2].title=q?'Severing Note':k?'Reaping Arc':'Rift dash'
     skill[3].title=q?'Ephemeral Transcendence':k?'Forte':'Azure Tempest'
     skill[4].title=q?'Billows Beneath Heaven':k?'Crimson Harvest':'Liberation'
   }
   const status=[]
   if(s.aura>0)status.push('Aero Aura '+Math.ceil(s.aura)+'s')
   if(s.clarity>0)status.push("Heaven's Clarity "+Math.ceil(s.clarity)+'s')
   if(s.shadows)status.push('Shadows ×'+s.shadows)
   if(s.erosion)status.push('Erosion ×'+s.erosion)
   set($('teamAura'),status.join('  ·  '))
   if(q){
      set($('qin'),'Qin Heart  '+s.heart)
      set($('cadence'),s.cadence+'  Sword Cadence')
      set($('stance'),s.trans?s.steps>=4?'Heaven’s Reckoning  ·  F':'Transcendence   '+s.steps+' / 4':s.form+'  ·  '+(s.flight?'Sword Flight':t.ascendant?'Ascendant':'Formless Heart Sword'))
      set($('power'),'STA  '+Math.floor(s.sta)+'     ·     Energy  '+s.energy+' / 125')
      $('flight').hidden=!s.flight
      if(s.flight){set($('flight'),'Flight Qi   '+Math.ceil(s.qi));$('flight').style.setProperty('--qi',s.qi+'%')}
      bars[0].style.transform='scaleX('+s.heart/100+')';bars[1].style.transform='scaleX('+s.cadence/100+')'
   }
   for(const [i,c] of cards.entries()){
      const m=t.members[i]
      c.el.classList.toggle('active',s.active===i)
      c.el.classList.toggle('locked',!ready(i))
      c.el.classList.toggle('full',m.concerto===100)
      c.ring.style.setProperty('--concerto',m.concerto+'%')
      c.el.title=NAMES[i]+(ready(i)?' · '+m.hp+' HP · '+m.concerto+' Concerto':' · coming soon')
      set(c.badge,i===1?s.trans?'Transcendence':'Normal':i===0?(s.manifest>0||rinManifest())?'Manifest':'Base':ready(i)?'Reaper':'Locked')
      set(c.cd,s.active!==i&&s.swap>0&&ready(i)?s.swap.toFixed(1):'')
      c.fill.style.transform='scaleX('+m.hp/12000+')'
   }
 }
}
