/* Local-first personal atlas. No build tool, account or network service required. */
(function(){
'use strict'
const $=id=>document.getElementById(id),all=q=>Array.from(document.querySelectorAll(q))
const pad=n=>String(n).padStart(2,'0')
function el(tag,txt='',cls=''){
 const e=document.createElement(tag)
 if(txt)e.textContent=txt
 if(cls)e.className=cls
 return e
}
const storage={
 get(k){try{return localStorage.getItem('hz.'+k)}catch{return null}},
 set(k,v){try{localStorage.setItem('hz.'+k,v);return true}catch{return false}}
}
const local=location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname)
const media=matchMedia('(prefers-reduced-motion: reduce)')
let paused=storage.get('motion')===null?media.matches:storage.get('motion')==='off'
let en=storage.get('language')==='en'
const say=(cn,english)=>en?english:cn
const name=t=>say(t.name,t.en||t.name)
const langNodes=all('[data-en]').map(n=>[n,n.textContent])
const labelNodes=all('[data-label]').map(n=>[n,n.ariaLabel||n.getAttribute('aria-label')])
let places=window.myPlaces.slice(),atlas=false,chosen=-1,filter='all',earth=null,touring=false,advanceTimer=0
const home=window.shanghai
const dataKey='places:'+JSON.stringify(window.myPlaces).split('').reduce((s,c)=>Math.imul(s,31)+c.charCodeAt(0)|0,0)
const valid=t=>!!t&&typeof t.name==='string'&&typeof t.en==='string'&&['region','country','place'].includes(t.kind)&&Number.isFinite(t.lat)&&Math.abs(t.lat)<=90&&Number.isFinite(t.lon)&&Math.abs(t.lon)<=180
if(local)try{
 const saved=JSON.parse(storage.get(dataKey))
 if(Array.isArray(saved)&&saved.every(valid))places=saved
}catch{}
window.portfolio={
 get english(){return en}, get paused(){return paused},
 load(src,key){
  if(window[key])return Promise.resolve(window[key])
  return new Promise((resolve,reject)=>{
   const s=el('script');s.src=src;s.onload=()=>resolve(window[key]);s.onerror=()=>reject(new Error(src))
   document.head.append(s)
  })
 }
}
function language(){
 document.documentElement.lang=say('zh-CN','en')
 $('lang').setAttribute('aria-label',say('English','中文'))
 for(const [n,zh] of langNodes)n.textContent=say(zh,n.dataset.en)
 for(const [n,zh] of labelNodes)n.setAttribute('aria-label',say(zh,n.dataset.label))
 globeButtons()
 if(atlas)drawList()
 earth?.refresh()
 document.dispatchEvent(new Event('site:language'))
}
$('lang').onclick=()=>{en=!en;storage.set('language',say('zh-CN','en'));language()}
const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'})
function updateClock(){if(!document.hidden)$('localTime').textContent=time.format(new Date())}
updateClock();setInterval(updateClock,1000)
const header=$('topbar'),menu=$('menu')
function toggleMenu(open){
 menu.setAttribute('aria-expanded',String(open));header.classList.toggle('open',open)
}
menu.onclick=()=>toggleMenu(!header.classList.contains('open'))
document.addEventListener('click',e=>{if(!e.target.closest('#menu,#lang'))toggleMenu(false)})
document.addEventListener('focusin',e=>{if(!header.contains(e.target))toggleMenu(false)})
const nav=all('#nav a')
function currentSection(){
 if(atlas)return
 header.classList.toggle('compact',scrollY>56)
 let active=nav.filter(a=>document.querySelector(a.hash).getBoundingClientRect().top<innerHeight*.43).pop()
 if(scrollY+innerHeight>=document.documentElement.scrollHeight-2)active=nav.at(-1)
 for(const a of nav)a.classList.toggle('active',active===a)
}
addEventListener('scroll',currentSection,{passive:true});addEventListener('resize',currentSection)
currentSection()

function globeButtons(){
 tourButton()
 const label=paused?say('播放动效','Play motion'):say('暂停动效','Pause motion')
 for(const btn of all('.pauseGlobe')){
  btn.setAttribute('aria-label',label);btn.title=label
  btn.querySelector('use').setAttribute('href',paused?'#play':'#pause')
 }
}
function motion(value){
 if(value)stopTour()
 paused=value
 document.body.classList.toggle('still',value)
 document.documentElement.style.scrollBehavior=value?'auto':'smooth'
 globeButtons();earth?.setPaused(paused)
 document.dispatchEvent(new Event('site:motion'))
}
media.addEventListener('change',e=>motion(e.matches))
for(const b of all('.pauseGlobe'))b.onclick=()=>{motion(!paused);storage.set('motion',paused?'off':'on')}
motion(paused);language()

const list=$('placesList'),filters=$('filter')
const coords=p=>Math.abs(p.lat).toFixed(2)+'°'+(p.lat>=0?'N':'S')+'   /   '+Math.abs(p.lon).toFixed(2)+'°'+(p.lon>=0?'E':'W')
function journey(){
 const t=places[chosen]
 const line=name(home)+(t?'  →  '+name(t):'')
 $('journey').replaceChildren(el('strong',line),el('small',coords(t||home)))
}
function highlight(reveal=false){
 for(const b of list.children){
  const active=+b.dataset.index===chosen
  b.setAttribute('aria-current',String(active))
  if(active&&reveal){
   const pos=b.getBoundingClientRect().top-list.getBoundingClientRect().top
   if(pos<0||pos+b.clientHeight>list.clientHeight)list.scrollTop+=pos-(list.clientHeight-b.clientHeight)/2
  }
 }
 journey()
}
function tourButton(){
 const btn=$('tour')
 btn.setAttribute('aria-pressed',String(touring))
 btn.querySelector('use').setAttribute('href',touring?'#pause':'#play')
 btn.querySelector('span').textContent=touring?say('停下','Stop'):say('逐站看','Tour')
 btn.title=touring?say('停止逐站浏览','Stop tour'):say('逐站浏览当前列表','Tour the filtered list')
 btn.disabled=!places.length
}
function stopTour(){clearTimeout(advanceTimer);touring=false;tourButton()}
function nextStop(){
 if(!touring||!atlas||document.hidden)return
 const ids=[...list.querySelectorAll('button')].map(b=>+b.dataset.index)
 const i=ids.indexOf(chosen)+1
 if(i>=ids.length){stopTour();return}
 select(ids[i],true)
 advanceTimer=setTimeout(nextStop,4600)
}
$('tour').onclick=()=>{
 if(touring){stopTour();return}
 if(!places.length)return
 if(+list.lastElementChild?.dataset.index===chosen)chosen=-1
 touring=true;tourButton();nextStop()
}
document.addEventListener('visibilitychange',()=>{
 clearTimeout(advanceTimer)
 if(touring&&!document.hidden)advanceTimer=setTimeout(nextStop,4600)
})
for(const type of ['pointerdown','wheel','keydown'])$('paths').addEventListener(type,stopTour,{passive:true})
$('atlas').addEventListener('click',e=>{if(!e.target.closest('#tour'))stopTour()},true)
list.addEventListener('wheel',stopTour,{passive:true})
list.addEventListener('touchstart',stopTour,{passive:true})
function drawList(){
 tourButton()
 $('totalPlaces').textContent=pad(places.length)+(places.length===1?' PLACE':' PLACES')
 const groups={all:say('全部','All'),region:say('国内','China'),country:say('海外','Abroad'),place:say('自添','Added')}
 if(!places.some(t=>t.kind===filter))filter='all'
 filters.replaceChildren();list.replaceChildren()
 for(const [kind,title] of Object.entries(groups)){
  const count=places.filter(t=>kind==='all'||kind===t.kind).length
  if(!count&&kind!=='all')continue
  const btn=el('button',title+' '+count);btn.setAttribute('aria-pressed',String(filter===kind))
  btn.onclick=()=>{
   filter=kind
   if(filter!=='all'&&places[chosen]?.kind!==filter)select(-1)
   drawList();filters.querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
  filters.append(btn)
 }
 places.forEach((t,i)=>{
  if(filter!=='all'&&t.kind!==filter)return
  const b=el('button','','destination')
  b.dataset.index=i
  b.append(el('i',pad(i+1)),el('span',name(t)))
  if(t.name!==t.en)b.append(el('small',say(t.en,t.name)))
  b.append(document.querySelector('.scrollHint svg').cloneNode(true))
  b.onclick=()=>select(i)
  list.append(b)
 })
 if(!places.length)list.append(el('p',say('用「编辑」添加下一站。','Choose Edit to add a place.'),'note'))
 list.scrollTop=0
 highlight(true)
}
function select(i,fromMap=false){
 chosen=i
 if(fromMap&&i>=0&&filter!=='all'&&places[i].kind!==filter){filter='all';drawList()}
 earth?.locate(i);highlight(fromMap)
}
let priorFocus,scrollBefore=0
function openMap(i=-1){
 if(atlas){select(i,true);return}
 priorFocus=document.activeElement;scrollBefore=scrollY;atlas=true;chosen=i;filter='all'
 toggleMenu(false)
 $('atlas').hidden=false
 document.body.classList.add('lock')
 $('edit').hidden=!local
 drawList()
 earth?.mode(true,i)
 $('exitMap').focus({preventScroll:true})
}
function closeMap(){
 stopTour();atlas=false;chosen=-1
 $('atlas').hidden=true
 document.body.classList.remove('lock')
 earth?.mode(false)
 window.scrollTo({top:scrollBefore,behavior:'instant'})
 currentSection()
 const to=priorFocus?.offsetWidth&&getComputedStyle(priorFocus).visibility==='visible'?priorFocus:menu
 to?.focus({preventScroll:true})
}
for(const b of all('.openMap'))b.onclick=()=>openMap()
for(const b of all('.resetGlobe'))b.onclick=()=>atlas?select(-1):earth?.mode(false)
$('exitMap').onclick=closeMap
$('zoomIn').onclick=()=>earth?.zoom(1.27)
$('zoomOut').onclick=()=>earth?.zoom(1/1.27)
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]'))return
 if(e.key==='Escape'){
  if(atlas)closeMap()
  else if(header.classList.contains('open')){toggleMenu(false);menu.focus()}
  else if(!$('studio').hidden)$('doneStudy').click()
 }
 if(atlas&&e.key==='Tab'){
  const items=[$('paths'),...all('#atlas button:not([hidden],[disabled])')]
  const i=items.indexOf(document.activeElement)
  e.preventDefault();items[(i+(e.shiftKey?-1:1)+items.length)%items.length]?.focus()
 }
})
document.addEventListener('DOMContentLoaded',async()=>{
 try{
  const original=places
  earth=await window.startEarth({paused,places,pick:openMap,en:()=>en,name})
  if(original!==places)earth.setPlaces(places)
  earth.setPaused(paused)
  if(atlas)earth.mode(true,chosen)
 }catch(err){
  console.error(err)
  $('space').append(el('p',say('地球载入失败，仍可打开足迹列表。','Globe unavailable. The atlas list is still accessible.'),'globeError'))
 }
})

// Changes are confined to this browser until the user exports the data file.
const editor=$('editor'),status=$('editStatus'),find=$('find'),matches=$('matches')
const history=[]
const report=text=>{status.textContent=text}
function manage(){
 const host=$('manage');host.replaceChildren()
 $('undo').disabled=history.length===0
 places.forEach((p,i)=>{
  const row=el('div'),remove=el('button','−')
  remove.setAttribute('aria-label',say('移除','Remove ')+name(p))
  remove.onclick=()=>save(places.filter((_,j)=>j!==i),-1,say('已移除','Removed ')+name(p))
  row.append(el('span',name(p)),el('small',coords(p)),remove);host.append(row)
 })
}
function save(next,index,message,revert=false){
 if(!local)return
 if(!revert)history.push({places,chosen})
 places=next;chosen=index;filter='all'
 const stored=storage.set(dataKey,JSON.stringify(places))
 report(message+(stored?'':say('。请及时导出，浏览器未能保存。',' · Export now. Browser storage is unavailable.')))
 manage();drawList();earth?.setPlaces(places);earth?.locate(index)
}
function add(p){
 const same=q=>q.name===p.name||q.en.toLowerCase()===p.en.toLowerCase()||Math.hypot(q.lat-p.lat,q.lon-p.lon)<.0001
 if([home,...places].some(same)){
  report(say('已在地图上。重名地点可以用不同名称手动添加。','Already on the map. For a namesake, add coordinates under a distinct name.'))
  return
 }
 if(!valid(p))return
 save([...places,p],places.length,say('已添加','Added ')+name(p))
 $('addPlace').reset();find.value='';matches.replaceChildren()
}
function lookup(){
 const needle=find.value.trim().toLowerCase().replace(/市$/,'')
 matches.replaceChildren()
 if(!needle||!window.cityIndex)return
 const best=[],rest=[]
 for(const row of window.cityIndex){
  const [zh,latin]=row,eng=latin.toLowerCase()
  if(zh===needle||eng===needle)best.unshift(row)
  else if(zh.startsWith(needle)||eng.startsWith(needle))best.push(row)
  else if(rest.length<6&&(zh.includes(needle)||eng.includes(needle)))rest.push(row)
 }
 for(const [zh,english,lat,lon,country] of best.concat(rest).slice(0,6)){
  const b=el('button')
  b.append(el('span',(zh?zh+'  /  ':'')+english),el('small',country+' ＋'))
  b.onclick=()=>add({name:zh||english,en:english,lat,lon,kind:'place'})
  matches.append(b)
 }
 if(!matches.firstChild)matches.append(el('p',say('试试英文拼写，或按坐标添加。','Try a different spelling or add coordinates.'),'note'))
}
$('edit').onclick=async()=>{
 if(!local)return
 manage();report('');editor.showModal()
 if(!window.cityIndex){
  try{await window.portfolio.load('assets/earth/cities.js','cityIndex');lookup()}
  catch{report(say('地名库未载入，仍可按坐标添加。','City list unavailable. Add coordinates instead.'))}
 }
}
$('undo').onclick=()=>{
 const prev=history.pop()
 if(prev)save(prev.places,prev.chosen,say('已撤销上一步','Undone'),true)
}
find.oninput=lookup
find.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)matches.querySelector('button')?.focus()}
$('addPlace').onsubmit=e=>{
 e.preventDefault()
 const n=$('placeName').value.trim()
 if(!n){$('placeName').focus();return}
 add({name:n,en:n,lat:$('lat').valueAsNumber,lon:$('lon').valueAsNumber,kind:'place'})
}
$('export').onclick=()=>{
 const json=obj=>JSON.stringify(obj,null,2).replaceAll('<','\\u003c')
 const text='window.shanghai = '+json(home)+';\nwindow.myPlaces = '+json(places)+';\n'
 const url=URL.createObjectURL(new Blob([text],{type:'text/javascript;charset=utf-8'}))
 const a=el('a');a.download='places.js';a.href=url;document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
 report(say('已请求下载，可替换 site/places.js。','Download requested. Replace site/places.js with the file.'))
}
for(const d of all('dialog')){
 d.querySelector('[data-close]').onclick=()=>d.close()
 d.addEventListener('click',e=>{
  if(e.target!==d)return
  const r=d.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
 })
}
$('creditBtn').onclick=()=>$('credits').showModal()
for(const a of all('.sources a')){a.target='_blank';a.rel='noreferrer'}
let copyTimer
$('copy').onclick=async()=>{
 const mail=document.querySelector('.mail a').getAttribute('href').slice(7)
 let ok=false
 try{await navigator.clipboard.writeText(mail);ok=true}catch{
  const input=el('textarea');input.value=mail
  input.style.cssText='position:fixed;opacity:0;top:0;left:0;'
  document.body.append(input);input.select()
  try{ok=document.execCommand('copy')}catch{}
  input.remove();$('copy').focus({preventScroll:true})
 }
 $('copyStatus').textContent=ok?say('已复制','Copied'):say('请长按邮箱复制','Select the address to copy')
 clearTimeout(copyTimer);copyTimer=setTimeout(()=>$('copyStatus').textContent='',2400)
}

// The album consists of still images. The reader controls every page change.
const photos=window.framesOfH,viewer=$('viewer'),tabs=$('photoChapters'),strip=$('strip')
const chapters={cat:['猫眼','Cat Eyes'],blue:['蓝调','Blue Hour'],print:['画报','Portraits'],off:['日常','Offstage'],press:['镜头内外','In Focus']}
const sections=[...new Set(photos.map(p=>p.chapter))]
let photoIndex=0,selectedPage=0,activeChapter=''
const describe=p=>'Haerin — '+say(p.zh,p.en)
const number=i=>pad(i+1)+' / '+pad(photos.length)
const chapter=p=>say(...chapters[p.chapter])
function byline(item,a,license){
 a.textContent=[item.source,item.by].filter(Boolean).join('  ·  ')+' ↗'
 a.href=item.href;a.title=item.originalTitle||item.title
 license.hidden=!item.license
 if(item.license){
  license.textContent=item.license+' ↗'
  license.href=item.licenseUrl
 }else{license.removeAttribute('href');license.textContent=''}
}
function page(i,retitle=false){
 const item=photos[i];selectedPage=i
 if(activeChapter!==item.chapter||retitle){
  activeChapter=item.chapter
  strip.replaceChildren()
  for(const btn of tabs.children){
   btn.setAttribute('aria-pressed',String(btn.dataset.chapter===activeChapter))
   btn.lastChild.textContent=say(...chapters[btn.dataset.chapter])
  }
  photos.forEach((p,n)=>{
   if(p.chapter!==activeChapter)return
   const b=el('button','','photograph'),img=el('img')
   b.dataset.photo=n
   b.setAttribute('aria-label',pad(n+1)+' · '+describe(p))
   b.title=describe(p)
   img.loading='lazy';img.alt='';img.src=p.file
   b.append(img,el('span',pad(n+1)))
   b.onclick=()=>page(n)
   strip.append(b)
  })
  strip.style.setProperty('--plates',strip.childElementCount)
 }
 for(const b of strip.children)b.setAttribute('aria-pressed',String(+b.dataset.photo===i))
 const hero=$('plateImage')
 hero.alt=describe(item)
 if(hero.getAttribute('src')!==item.file)hero.src=item.file
 $('plateButton').setAttribute('aria-label',say('放大照片','Enlarge image')+' · '+describe(item))
 $('plateNumber').textContent=number(i)
 $('sheetCount').textContent=number(i)
 byline(item,$('plateSource'),$('plateLicense'))
}
function photo(i){
 photoIndex=(i+photos.length)%photos.length
 const item=photos[photoIndex]
 const frame=$('fullPhoto')
 frame.alt=describe(item);frame.src=item.file
 $('photoNumber').textContent=number(photoIndex)
 $('viewerChapter').textContent='  /  '+chapter(item)
 $('photoTitle').textContent=item.title
 byline(item,$('photoSource'),$('photoLicense'))
 if(!viewer.open)viewer.showModal()
}
for(const [i,key] of sections.entries()){
 const b=el('button')
 b.dataset.chapter=key
 b.append(el('small',pad(i+1)),el('span',say(...chapters[key])))
 b.onclick=()=>page(photos.findIndex(p=>p.chapter===key))
 tabs.append(b)
}
tabs.hidden=sections.length<2
function stepButtons(e){
 const dir=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
 const host=e.currentTarget
 if(!dir)return
 e.preventDefault()
 const btn=host.children[([...host.children].indexOf(document.activeElement)+dir+host.childElementCount)%host.childElementCount]
 btn.focus({preventScroll:true});btn.click()
}
tabs.onkeydown=strip.onkeydown=stepButtons
function attribution(){
 const colophon=$('photoColophon');colophon.replaceChildren()
 const pubs=[...new Map(photos.filter(x=>!x.license).map(x=>[x.source,x])).values()]
 if(pubs.length){
  const line=el('p')
  for(const p of pubs){
   if(line.childNodes.length)line.append(' · ')
   const a=el('a',p.source)
   a.href=p.href;a.target='_blank';a.rel='noreferrer';line.append(a)
  }
  colophon.append(line)
 }
 const items=photos.filter(x=>x.license)
 if(!items.length)return
 colophon.append(el('p',say('以下静帧来自维基共享资源。这里保留了原始文件，缩略图按版面显示。','The following stills are from Wikimedia Commons. Files are unchanged. Thumbnails are framed to fit the page.')))
 for(const p of items){
  const line=el('p'),src=el('a',p.originalTitle),cc=el('a',p.license)
  src.href=p.href;cc.href=p.licenseUrl
  for(const a of [src,cc]){a.target='_blank';a.rel='noreferrer'}
  line.append(src,' · '+p.source+' · ',cc);colophon.append(line)
 }
}
page(0);attribution()
document.addEventListener('site:language',()=>{page(selectedPage,true);attribution()})
$('album').onclick=$('plateButton').onclick=()=>photo(selectedPage)
$('prior').onclick=()=>photo(photoIndex-1)
$('following').onclick=()=>photo(photoIndex+1)
viewer.addEventListener('close',()=>page(photoIndex))
viewer.addEventListener('keydown',e=>{
 if(e.key==='ArrowLeft')photo(photoIndex-1)
 if(e.key==='ArrowRight')photo(photoIndex+1)
 if(e.key==='Home'){e.preventDefault();photo(0)}
 if(e.key==='End'){e.preventDefault();photo(photos.length-1)}
})
let touch
$('fullPhoto').addEventListener('touchstart',e=>touch=e.touches.length===1?e.touches[0]:null,{passive:true})
$('fullPhoto').addEventListener('touchend',e=>{
 const end=e.changedTouches[0]
 if(!touch||!end)return
 const dx=end.clientX-touch.clientX,dy=end.clientY-touch.clientY
 if(Math.abs(dx)>52&&Math.abs(dx)>Math.abs(dy)*1.6)photo(photoIndex+(dx>0?-1:1))
 touch=null
},{passive:true})

// The star beside the signature reveals a personal constellation.
const star=$('catStar'),cat=$('catSky')
const lights=[[41,78],[43,23],[78,47],[129,44],[165,16],[173,73],[169,104],[142,128],[105,136],[64,127],[40,105],[13,75],[17,114],[200,67],[200,105],[79,86],[130,84],[108,97]]
for(const [i,[x,y]] of lights.entries()){
 const point=document.createElementNS('http://www.w3.org/2000/svg','circle')
 point.setAttribute('cx',x);point.setAttribute('cy',y);point.setAttribute('r',i===1||i===4?3.4:i%2?2.3:1.75)
 point.style.animationDelay=i*.025+'s';$('catDots').append(point)
}
star.onclick=()=>{
 cat.hidden=!cat.hidden;star.setAttribute('aria-pressed',String(!cat.hidden))
 star.querySelector('use').setAttribute('href',cat.hidden?'#star':'#cat')
 document.body.classList.toggle('stargazing',!cat.hidden)
}
star.onfocus=star.onpointerenter=()=>{star.title=star.getAttribute('aria-label')}

// Keep the platform pointer. A small halo follows it on fine pointing devices.
if(matchMedia('(any-pointer:fine)').matches){
 const cursor=$('cursor')
 let x=0,y=0,cx=0,cy=0,frame,magnet
 const release=()=>{if(magnet){magnet.style.removeProperty('--mx');magnet.style.removeProperty('--my');magnet=null}}
 function move(){
  frame=0;cx+=(x-cx)*.26;cy+=(y-cy)*.26
  cursor.style.transform='translate3d('+cx+'px,'+cy+'px,0) translate(-50%,-50%)'
  if(Math.hypot(x-cx,y-cy)>.3&&!paused)frame=requestAnimationFrame(move)
 }
 function hide(){cursor.style.opacity=0;release()}
 document.addEventListener('pointermove',e=>{
  if(paused||e.pointerType==='touch'||e.target.closest('dialog,.photograph')){hide();return}
  x=e.clientX;y=e.clientY
  if(!+cursor.style.opacity){cx=x;cy=y}
  if(!atlas&&scrollY<innerHeight){
   $('sky').style.translate=((x/innerWidth-.5)*-13)+'px '+((y/innerHeight-.5)*-10)+'px'
   if(!cat.hidden)cat.style.translate=((x/innerWidth-.5)*18)+'px '+((y/innerHeight-.5)*12)+'px'
  }
  cursor.style.opacity='.86'
  cursor.classList.toggle('hover',!!e.target.closest('button,a,input,summary'))
  const n=e.target.closest('.magnet')
  if(magnet!==n){release();magnet=n}
  if(n){
   const r=n.getBoundingClientRect()
   n.style.setProperty('--mx',((x-r.left-r.width*.5)*.108)+'px')
   n.style.setProperty('--my',((y-r.top-r.height*.5)*.15)+'px')
  }
  if(!frame)frame=requestAnimationFrame(move)
 },{passive:true})
 document.addEventListener('pointerdown',()=>cursor.classList.add('pressing'))
 document.addEventListener('pointerup',()=>cursor.classList.remove('pressing'))
 document.addEventListener('site:motion',hide)
 document.documentElement.addEventListener('pointerleave',hide)
 window.addEventListener('blur',hide)
}
})()

document.getElementById('readMore').onclick=()=>document.getElementById('reading').showModal()
