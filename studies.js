// Two explanatory sketches. Coordinates are local to the drawings, in SVG units.
(function(){
'use strict'
const $=id=>document.getElementById(id),set=(id,prop,v)=>$(id).setAttribute(prop,String(v))
const text=(zh,en)=>window.portfolio.english?en:zh
function result(id,txt,alert){
 $(id).textContent=txt
 $(id).classList.toggle('contactPoint',alert)
}
function drawer(){
 const bottom=17+$('drawerPos').valueAsNumber*1.42,blocked=bottom>=99
 set('drawerShape','transform','translate(0 '+bottom+')')
 set('bowlMark','transform','translate('+(blocked?195:350)+' 0)')
 set('stopMark','opacity',blocked?1:0)
 const y=bottom+37
 const path='M195 119 V'+(y-16)+'q0 16 16 16H341q16 0 16-16V135Q357 119 373 119H467'
 set('detour','d',blocked?path:'M195 119H467')
 result('drawerResult',blocked?text('受阻，绕行','Blocked · Detour'):text('可以直行','Clear path'),blocked)
}
// Sample the lemon's own outline once to stop narrow fingers at the fruit.
const fruit=$('lemonShape'),length=fruit.getTotalLength()
const surface=Array.from({length:540},(_,i)=>fruit.getPointAtLength(i*length/540))
function lemon(){
 const half=$('gripPos').valueAsNumber*.88
 const x=265-half,r=265+half
 const rim=Math.max(102,103+(90-half-7.5)/.4)
 let y=173
 for(const p of surface){
  const d=Math.abs(p.x-265)
  if(d>=half&&d<=half+7.5)y=Math.min(y,p.y-.8)
 }
 const blocked=rim<y
 y=Math.min(y,rim)
 set('gripShape','transform','translate(0 '+y+')')
 set('gripJawL','transform','translate('+x+' 0) scale(-1 1)')
 set('gripJawR','transform','translate('+r+' 0)')
 set('gripPath','d','M'+x+' 22V180M'+r+' 22V180')
 const dx=Math.min(half+7.5,95.5)
 const circles=$('touchMarks').children
 for(let i=0;i<2;i++){
  circles[i].setAttribute('cx',265+(i?dx:-dx))
  circles[i].setAttribute('cy',Math.max(103,y))
 }
 set('touchMarks','opacity',blocked?1:0)
 result('gripResult',blocked?text('先碰到碗','Bowl in the way'):text('可以靠近柠檬','Clear approach'),blocked)
}
for(const [id,fn] of [['drawerPos',drawer],['gripPos',lemon]]){
 const input=$(id),row=input.closest('details')
 const update=()=>{input.style.setProperty('--fraction',input.value+'%');fn()}
 input.oninput=update
 document.addEventListener('site:language',update)
 row.addEventListener('toggle',()=>{
  if(!row.open)return
  let rect=row.getBoundingClientRect()
  if(rect.top<78||rect.bottom>innerHeight-8)row.scrollIntoView({block:'start',behavior:window.portfolio.paused?'instant':'smooth'})
 })
 update()
}
})()
