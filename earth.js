/* Perspective sphere. Flight vertices and the surface shader share the same camera basis. */
(function(){
'use strict';
const TAU=2*Math.PI, rad=Math.PI/180, D=2.65, F=Math.sqrt(D*D-1)
const {sin,cos,asin,acos,atan2,sqrt,min,max,abs,hypot}=Math
const clamp=(x,a,b)=>min(b,max(a,x)), mix=(a,b,t)=>a+(b-a)*t
const wrap=x=>atan2(sin(x),cos(x))
const $=id=>document.getElementById(id)
const vertex='attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}'
const fragment=`
precision highp float;
uniform sampler2D dayMap,nightMap,cloudMap;
uniform vec2 origin;
uniform float R, yaw, pitch, roll;
const float D=2.65;
const float F=2.45407824;
const float PI=3.14159265;
void main(){
 vec2 v=(gl_FragCoord.xy-origin)/R;
 float d=length(v), r2=dot(v,v);
 vec2 edge=v/max(d,0.0001);
 vec2 sun=normalize(vec2(-.57,.821));
 float diffuse=max(0.,dot(edge,sun));
 float a=pow(diffuse,3.);
 float b=pow(diffuse,28.);
 float h=abs(d-1.);
 vec3 rim=vec3(.05,.31,.83)*(.2+.80*a)+vec3(.28,.52,.52)*b;
 vec3 air=rim*(.52*exp(-h*42.)+1.02*exp(-h*182.))
   +vec3(.14,.38,.98)*exp(-h*7.5)*(.025+.35*a+.6*b)
   +vec3(.75,.89,1.)*exp(-h*380.)*(.25+.75*a);
 if(d>=1.0){gl_FragColor=vec4(air,0.);return;}
 float z=(D*r2+F*F*sqrt(max(0.,1.-r2)))/(F*F+r2);
 vec3 n=vec3(v*(D-z)/F,z);
 float angleZ=atan(n.y,n.x)-roll;
 vec2 r=vec2(cos(angleZ),sin(angleZ))*length(n.xy);
 vec3 world=vec3(r.x,r.y*cos(pitch)+z*sin(pitch),z*cos(pitch)-r.y*sin(pitch));
 vec2 uv=vec2(fract(.5+(atan(world.x,world.z)+yaw)/(2.*PI)),.5-asin(clamp(world.y,-1.,1.))/PI);
 vec3 light=normalize(vec3(-.58,.84,-.49));
 float inc=dot(n,light);
 float dusk=smoothstep(-.20,.24,inc);
 float day=smoothstep(-.025,.52,inc);
 vec3 albedo=texture2D(dayMap,uv).rgb;
 vec3 night=texture2D(nightMap,uv).rgb;
 float cloud=texture2D(cloudMap,uv).r;
 float land=1.-smoothstep(.018,.19,albedo.b-albedo.r);
 float terrain=dot(albedo,vec3(.31,.57,.12));
 vec3 sea=vec3(.007,.033,.092)+vec3(.01,.075,.178)*dusk;
 vec3 rock=vec3(.013,.036,.080)+vec3(.066,.118,.19)*terrain;
 vec3 ground=mix(sea,rock,land);
 vec3 earth=mix(ground,mix(vec3(.02,.118,.30),vec3(.30,.43,.56)*terrain,land),day);
 float lights=pow(max(0.,night.r-.053),.91);
 float soft=max(0.,night.r-.035);
 vec3 cities=vec3(1.75,1.06,.47)*lights+vec3(.35,.39,.41)*lights*lights;
 cities+=vec3(.36,.17,.033)*soft;
 earth+=cities*(1.-day*.9)*(1.-cloud*.31);
 float g=texture2D(cloudMap,uv+vec2(.00048,-.0002)).r;
 float body=max(0.,cloud-.13*g);
 vec3 clouds=mix(vec3(.105,.185,.29),vec3(.71,.87,.98),min(1.,day*.76+.4*dusk));
 earth+=clouds*body*(.24+.78*day+.35*dusk);
 earth+=max(cloud-g,0.)*vec3(.12,.22,.31)*(.11+day);
 float horizon=1.-sqrt(max(.000001,1.-r2));
 earth+=vec3(.045,.235,.55)*pow(horizon,2.4)*(.35+1.4*a);
 earth+=vec3(.09,.20,.34)*pow(horizon,1.32)*dusk;
 earth+=rim*exp(-h*23.)*(.22+.52*dusk);
 earth+=air;
 gl_FragColor=vec4(earth,1.);
}`
// Intersecting fragments outside the limb use additive premultiplied color on a transparent surface.
function renderer(canvas,maps){
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,preserveDrawingBuffer:true,powerPreference:'low-power'})
 if(!gl)return null
 function shader(type,src){
  const s=gl.createShader(type)
  gl.shaderSource(s,src);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  return s
 }
 const program=gl.createProgram()
 gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex))
 gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment))
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const a=gl.getAttribLocation(program,'position')
 gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(a)
 const u=s=>gl.getUniformLocation(program,s)
 const [center,radius,yaw,pitch,roll]=['origin','R','yaw','pitch','roll'].map(u)
 maps.forEach((img,i)=>{
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  const maxW=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),innerWidth<670?4096:8192)
  if(img.width>maxW){
   const c=document.createElement('canvas');c.width=maxW;c.height=maxW/2
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);img=c
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img)
  const pot=!(img.width&(img.width-1))
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,pot?gl.REPEAT:gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.uniform1i(u(['dayMap','nightMap','cloudMap'][i]),i)
 })
 return (p,ratio)=>{
  gl.viewport(0,0,canvas.width,canvas.height)
  gl.uniform2f(center,p.x*ratio,canvas.height-p.y*ratio)
  gl.uniform1f(radius,p.r*ratio);gl.uniform1f(yaw,p.lon);gl.uniform1f(pitch,p.lat);gl.uniform1f(roll,p.roll)
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
// Reduced resolution ray casting for browsers without WebGL.
function software(canvas,maps){
 const c=canvas.getContext('2d'),w=2048,h=1024,im=document.createElement('canvas')
 im.width=w;im.height=h
 const ctx=im.getContext('2d',{willReadFrequently:true})
 const [land,night,cloud]=maps.map(t=>{ctx.drawImage(t,0,0,w,h);return ctx.getImageData(0,0,w,h).data})
 return (p,ratio)=>{
  const W=canvas.width,H=canvas.height,b=c.createImageData(W,H),out=b.data,R=p.r*ratio
  const ax=p.x*ratio,ay=p.y*ratio,C=cos(p.lat),S=sin(p.lat),cr=cos(p.roll),sr=sin(p.roll)
  const halo=c.createRadialGradient(ax,ay,R*.97,ax,ay,1.25*R)
  halo.addColorStop(0,'#2291ff');halo.addColorStop(.12,'#1265ce88');halo.addColorStop(1,'#068aff00')
  for(let j=max(0,Math.floor(ay-R));j<min(H,ay+R);j++){
   const v=(ay-j)/R
   for(let i=max(0,Math.floor(ax-R));i<min(W,ax+R);i++){
    const u=(i-ax)/R,q=u*u+v*v;if(q>=1)continue
    const f=sqrt(1-q),z=(D*q+F*F*f)/(F*F+q),x=(u*cr+v*sr)*(D-z)/F,y=(v*cr-u*sr)*(D-z)/F
    const at=(clamp(Math.floor((.5-asin(clamp(y*C+z*S,-1,1))/Math.PI)*h),0,h-1)*w+Math.floor((1.5+(atan2(x,z*C-y*S)+p.lon)/TAU)%1*w))*4
    const s=clamp((-.57*u+.82*v)*(D-z)/F-.49*z,0,1),glow=(1-f)**4
    const edge=glow*(.3+s*2),l=max(0,night[at]-14)*(1-s)
    const fog=cloud[at]*(.05+s*.92)+land[at+1]*(.065+.38*s),t=4*(j*W+i)
    out[t]=3+2*l+fog*.72+edge*48;out[t+1]=9+1.26*l+fog+edge*133
    out[t+2]=20+.61*l+fog*1.3+edge*225+s*52;out[t+3]=255
   }
  }
  c.putImageData(b,0,0);c.globalCompositeOperation='destination-over';c.fillStyle=halo;c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over'
 }
}
function point(place){
 const l=place.lon*rad,f=place.lat*rad
 return [cos(f)*sin(l),sin(f),cos(f)*cos(l)]
}
function route(start,end,index){
 const u=point(start),v=point(end)
 const angle=acos(clamp(u[0]*v[0]+u[1]*v[1]+u[2]*v[2],-1,1))
 const axis=v.map((n,i)=>n-cos(angle)*u[i])
 const len=hypot(...axis)
 const tangent=len<1e-8?[cos(start.lon*rad),0,-sin(start.lon*rad)]:axis.map(x=>x/len)
 // A parabolic altitude profile on a great circle keeps both endpoints on the sphere.
 const height=min(.315,.012+min(.041,.70*angle)+.27*angle**.84)
 const pts=[]
 for(let i=0;i<=100;i++){
  const t=i/100,s=angle*t,h=1+4*t*(1-t)*height
  pts.push(u.map((x,k)=>h*(x*cos(s)+tangent[k]*sin(s))))
 }
 const mid=pts[50].map(x=>x/(1+height))
 // Move off the great-circle plane. Looking straight down at the arc makes it look flat.
 const n=[u[1]*tangent[2]-u[2]*tangent[1],u[2]*tangent[0]-u[0]*tangent[2],u[0]*tangent[1]-u[1]*tangent[0]]
 const bend=(n[1]<0?-1:1)*clamp(.55-.16*angle,.20,.55)
 const at=mid.map((x,k)=>x*cos(bend)-n[k]*sin(bend))
 const view={lon:atan2(at[0],at[2]),lat:asin(clamp(at[1],-1,1)),roll:0,panX:0,panY:0,zoom:1}
 const project=projector({...view,x:0,y:0,r:1})
 const screen=pts.map(project),xs=screen.map(v=>v.x),ys=screen.map(v=>v.y)
 if(screen.every(p=>p.visible)){
  view.panX=-(min(...xs)+max(...xs))*.5
  view.panY=-(min(...ys)+max(...ys))*.5
  view.zoom=clamp(1.26/max(.001,max(...xs)-min(...xs),max(...ys)-min(...ys)),.86,7.5)
 }else{view.lon=end.lon*rad;view.lat=end.lat*rad}
 return {place:end,pts,angle,index,view}
}
function projector(p){
 const c=cos(p.lon),s=sin(p.lon),v=sin(p.lat),h=cos(p.lat),cr=cos(p.roll),sr=sin(p.roll)
 return pt=>{
  const a=c*pt[0]-s*pt[2],d=s*pt[0]+c*pt[2],b=h*pt[1]-v*d,z=v*pt[1]+h*d
  const mult=F/(D-z)
  return {x:p.x+(a*cr-b*sr)*mult*p.r,y:p.y-(a*sr+b*cr)*mult*p.r,
    visible:z>=1/D-.0001||(a*a+b*b)*mult*mult>=1}
 }
}
function background(c,w,h,p){
 let t=437153
 const rnd=()=>{t=(1664525*t+1013904223)>>>0;return t/4294967296}
 const spot=(x,y,r,col)=>{
  const g=c.createRadialGradient(x,y,0,x,y,r)
  col.forEach(([k,v])=>g.addColorStop(k,v))
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 c.clearRect(0,0,w,h)
 spot(.43*w,.38*h,min(w,h)*.91,[[0,'#12325b6b'],[.65,'#101e3b29'],[1,'#07143200']])
 spot(.98*w,.02*h,h*.63,[[0,'#183c6825'],[1,'#08142600']])
 for(let i=0;i<w*h/750;i++){
  let x=rnd()*w,y=rnd()*h,r=(.15+.9*rnd()**3),o=.14+.72*rnd()**2
  if(i%77===0){spot(x,y,r*8,[[0,'#559fff87'],[1,'#4489ff00']]);r+=.38}
  c.fillStyle='rgba(182,212,255,'+o+')';c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
 }
}
function dot(c,x,y,size,alpha,fill){
 c.globalAlpha=alpha;c.beginPath();c.arc(x,y,size,0,TAU);c.fillStyle=fill;c.fill()
}
const G='#ffcf8a',W='#fff9e9',L='#e3f3ff'
function spot(c,x,y,r,gold){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 const a=gold?'255,153,65':'118,193,255'
 g.addColorStop(0,'rgba('+a+',.87)');g.addColorStop(.27,'rgba('+a+',.33)');g.addColorStop(1,'rgba('+a+',0)')
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}

window.startEarth=async function(opts){
 let maps=await Promise.all(window.earthMaps.map(src=>{const im=new Image();im.src=src;return im.decode().then(()=>im)}))
 let canvas=$('earth'),draw,soft=false
 function useFallback(){
  const alt=document.createElement('canvas')
  alt.id='earth';alt.setAttribute('aria-hidden','true');canvas.replaceWith(alt);canvas=alt
  soft=true;draw=software(canvas,maps)
 }
 try{draw=renderer(canvas,maps);if(!draw)useFallback()}catch(e){console.warn(e);useFallback()}
 const host=$('space'),sky=$('sky'),layer=$('paths'),c=layer.getContext('2d'),bg=sky.getContext('2d')
 const home=window.shanghai,root=point(home)
 let w,h,dpr,res,mobile=false,focused=false,paused=opts.paused,visible=true,dirty=true,hover=-1,chosen=-1
 let points=[],routes=[],clock=0,frame=0,prev=0,px=0,py=0,drag=false,drift=true,phase=0,tap=null,pinch=0
 const pointers=new Map()
 const def=()=>({lon:131*rad,lat:17*rad,roll:-.455,zoom:1,panX:0,panY:0})
 const p=Object.assign({x:0,y:0,r:1},def()),target=def()
 function setPlaces(arr){routes=arr.map((v,i)=>route(home,v,i));chosen=hover=-1;dirty=true;wake()}
 function size(){
  w=host.clientWidth;h=host.clientHeight;mobile=matchMedia("(max-width:760px) and (orientation:portrait),(max-width:530px)").matches
  dpr=min(window.devicePixelRatio||1,2)
  res=soft?min(.95,900/w):min(dpr,2160/w,1720/h)
  ;[sky,layer,canvas].forEach(el=>{el.width=Math.round(w*(el===canvas?res:dpr));el.height=Math.round(h*(el===canvas?res:dpr))})
  c.setTransform(dpr,0,0,dpr,0,0);bg.setTransform(dpr,0,0,dpr,0,0)
  background(bg,w,h,p);dirty=true;wake()
 }
 function targetRect(){
  if(focused)return mobile?[w*.5,h*.302,min(w*.445,h*.214)]:[w*.65,h*.503,min(w*.305,h*.377)]
  if(w/h<=.90&&!mobile)return [w*.546,h*.635,min(w*.47,h*.295)]
  return mobile?[w*.574,h*.635,min(w*.58,h*.292)]:[w*.742,h*.615,min(w*.36,h*.51)]
 }
 function moveCamera(dt,force){
  const [x,y,r]=targetRect()
  const k=force||paused?1:1-Math.exp(-dt*(drag?31:5.7))
  const a=drift&&!soft&&!focused?sin(phase*.155)*.031:0
  const q={x:x+r*target.zoom*target.panX,y:y+r*target.zoom*target.panY,lon:p.lon+wrap(target.lon+a-p.lon),lat:target.lat,roll:target.roll,zoom:target.zoom}
  let changed=force
  for(const key of Object.keys(q)){
   let diff=q[key]-p[key],tol=key==='x'||key==='y'?.035:.000065
   if(abs(diff)>tol){p[key]+=diff*k;changed=true}
   else p[key]=q[key]
  }
  const nextR=r*p.zoom
  if(abs(nextR-p.r)>.01)changed=true
  p.r=nextR
  return changed
 }
 function fireline(points,alpha,width,color){
  let on=false;c.beginPath()
  for(const a of points){if(!a.visible){on=false;continue}if(!on)c.moveTo(a.x,a.y);else c.lineTo(a.x,a.y);on=true}
  c.strokeStyle=color;c.globalAlpha=alpha;c.lineWidth=width;c.stroke()
 }
 function lightTrail(path,t,col,opacity){
  const i=Math.floor(t*100),u=path[i],v=path[min(100,i+1)]
  if(!u.visible||!v.visible)return
  const x=mix(u.x,v.x,t*100-i),y=mix(u.y,v.y,t*100-i)
  c.globalAlpha=opacity;spot(c,x,y,7,true);dot(c,x,y,1.4,opacity,W)
  const a=path[max(0,i-8)],g=c.createLinearGradient(a.x,a.y,x,y)
  g.addColorStop(0,'rgba(255,200,113,0)');g.addColorStop(1,col)
  fireline(path.slice(max(0,i-8),i+1),opacity,1.65,g)
 }
 function paint(){
  const f=projector(p),sh=f(root),focus=hover>=0?hover:chosen
  points=[];c.clearRect(0,0,w,h);c.lineCap='round'
  const compact=mobile?1:1.18
  // Sparse orbit details skim the outer limb. Pointer parallax stops when motion is off.
  const sx=p.x-.566*p.r,sy=p.y-.824*p.r
  const shine=.83+.135*sin(clock*.66)
  c.globalCompositeOperation='lighter'
  c.globalAlpha=shine
  const g=c.createRadialGradient(sx,sy,0,sx,sy,p.r*.37)
  g.addColorStop(0,'#fffefd');g.addColorStop(.045,'#e0fcffed');g.addColorStop(.11,'#68c2ff90');g.addColorStop(.32,'#2b86ff3d');g.addColorStop(1,'#184fff00')
  c.fillStyle=g;c.fillRect(sx-p.r*.38,sy-p.r*.38,p.r*.76,p.r*.76)
  c.save();c.translate(sx,sy);c.rotate(-.075);c.scale(1,.012)
  spot(c,0,0,p.r*.48,false);c.restore()
  for(const rt of routes){
   const active=focus===rt.index,far=rt.angle>1
   const path=rt.pts.map(f),end=path[100]
   const opacity=active?1:focus>=0?.14:far?.87:.62
   c.globalAlpha=opacity
   fireline(path,opacity*.18,active?6:3,'#67a8ee')
   fireline(path,opacity,active?1.65:far?1.07:.98,active?W:far?'#b4d9ff':'#c4e4ff')
   if(!paused||active||far){
    let travel=(clock/(far?5.6:3.7)+.376*rt.index+.21)%1
    if(active&&chosen>=0)travel=((clock-selectedAt)/3.8)%1
    lightTrail(path,travel,W,opacity)
   }
   if(end.visible){
    points.push({...end,index:rt.index})
    c.globalAlpha=active?1:focus>=0?.45:.86
    spot(c,end.x,end.y,active?13:6,active)
    dot(c,end.x,end.y,active?3.3:1.6,focus>=0&&!active?.59:.92,active?W:L)
    if(active){c.beginPath();c.arc(end.x,end.y,8,0,TAU);c.strokeStyle=G;c.lineWidth=1;c.stroke()}
   }
  }
  if(sh.visible){
    c.globalAlpha=1;spot(c,sh.x,sh.y,26,true)
    for(let i=0;i<2;i++){
      let t=(clock*.39+i*.5)%1
      c.beginPath();c.arc(sh.x,sh.y,(7+15*t)*compact,0,TAU);c.lineWidth=1;c.globalAlpha=(1-t)*.88;c.strokeStyle=G;c.stroke()
    }
    dot(c,sh.x,sh.y,4.3,1,W)
  }
  c.globalCompositeOperation='source-over';c.globalAlpha=1
  const busy=[]
  function label(a,txt,ox,oy,hero=false,bright=false){
    const font=hero?(mobile?14:16):(mobile?11:12)
    c.font=(hero?'600 ':'400 ')+font+'px "Helvetica Neue","PingFang SC",Arial,sans-serif'
    const length=c.measureText(txt).width
    if(hero||bright){
      if(ox<0&&a.x+ox-length<6||ox>0&&a.x+ox+length>w-6)ox=-ox
      if(a.y+oy<(focused?55:75)||a.y+oy>(mobile&&focused?h*.46:h-50))oy=-oy
    }
    const l=ox>0?a.x+ox:a.x+ox-length,top=a.y+oy
    if(l<6||l+length>w-5||top<18||top>h-16)return
    if(focused&&mobile&&(top<54||top>h*.47))return
    if(!focused&&(mobile||w/h<=.90?top<h*.32:top<h*.11||l<w*.405))return
    if(!bright&&!hero&&busy.some(z=>abs(z.t-top)<22&&l+length>z.l-9&&l<z.r+9))return
    if(!hero&&!bright&&(!mobile&&!focused&&w/h>.90&&l<w*.424||mobile&&top<(focused?h*.105:h*.379)))return
    if(!hero&&!bright&&points.some(z=>z.x>l-4&&z.x<l+length+4&&abs(z.y-top)<10))return
    c.save()
    if(hero||bright){
     c.beginPath();c.moveTo(a.x,a.y);c.lineTo(a.x+ox*.64,top);c.lineTo(ox>0?l-6:l+length+6,top)
     c.strokeStyle=hero?'#ffdb9baa':'#f4faff9c';c.lineWidth=.95;c.stroke()
    }
    c.shadowColor='#000a17';c.shadowBlur=6;c.textBaseline='middle'
    c.lineWidth=3;c.strokeStyle='rgba(0,8,23,.68)';c.strokeText(txt,l,top)
    c.fillStyle=hero?'#ffe0b2':bright?'#fff':'#cee0ef';c.fillText(txt,l,top)
    c.restore();busy.push({l,r:l+length,t:top});a.rect={l,t:top,w:length}
  }
  if(sh.visible){
    const side=sh.x>w-(mobile?112:159)?-1:1
    label(sh,opts.en()?'Shanghai':mobile?'上海':'上海  SHANGHAI',side*(mobile?26:41),sh.y<107?26:-24,true)
  }
  let sel=points.find(z=>z.index===focus)
  if(sel)label(sel,opts.name(routes[focus].place),sel.x<sh.x?-39:39,sel.y>sh.y?29:-30,false,true)
  const anchors={新疆:[-18,-14],西藏:[-27,8],辽宁:[11,-15],泰国:[-18,14],马来西亚:[15,9],美国:[11,13],加拿大:[14,12],海南:[14,12],四川:[-12,16],内蒙古:[-15,-17]}
  for(const a of points){
    if(a===sel||focus>=0)continue
    const t=routes[a.index].place,anchor=anchors[t.name]
    if(!anchor&&!(focused&&p.zoom>1.66))continue
    if(mobile&&!focused&&!['新疆','泰国','马来西亚','辽宁'].includes(t.name))continue
    label(a,opts.name(t),...(anchor||[10,-12]))
  }
 }
 function tick(ms){
  frame=0;if(!visible)return
  if(!dirty&&prev&&ms-prev<(soft?50:1000/60-1)){wake();return}
  const dt=prev?min(.06,(ms-prev)/1e3):.016
  prev=ms
  if(!paused){clock+=dt;phase+=dt}
  const moved=moveCamera(dt,dirty&&p.r===1)
  if(dirty||moved)draw(p,res)
  paint();dirty=false
  if(!paused||moved||drag)wake()
 }
 function wake(){if(!frame&&visible)frame=requestAnimationFrame(tick)}
 function changed(){dirty=true;wake()}
 function hit(x,y){
  let best=-1,d=mobile?19:12
  for(const a of points){
    const r=a.rect,dist=hypot(x-a.x,y-a.y)
    if(dist<d){d=dist;best=a.index}
    if(r&&x>=r.l&&x<=r.l+r.w&&abs(y-r.t)<9){best=a.index;d=0}
  }
  return best
 }
 const xy=e=>{let box=layer.getBoundingClientRect();return{x:e.clientX-box.left,y:e.clientY-box.top}}
 let selectedAt=0
 function locate(i,stay=false){
  hover=-1;chosen=i;selectedAt=clock;drift=false
  if(i>=0){
    if(!stay)Object.assign(target,routes[i].view)
  }else Object.assign(target,focused?{lon:116*rad,lat:24*rad,roll:-.11,zoom:1,panX:0,panY:0}:def())
  changed()
 }
 function zoom(by){drift=false;target.zoom=clamp(target.zoom*by,.72,focused?9:2.6);changed()}
 function rotate(dx,dy){
   drift=false;target.lon-=dx/(p.r*1.25);target.lat=clamp(target.lat+dy/(p.r*1.25),-Math.PI/2,Math.PI/2)
   hover=-1;changed()
 }
 layer.addEventListener('pointerdown',e=>{
   if(e.button!==0)return
   const v=xy(e);pointers.set(e.pointerId,v);tap=pointers.size===1?v:null;px=v.x;py=v.y
   drag=true;pinch=0;hover=-1;layer.setPointerCapture(e.pointerId);layer.style.cursor='grabbing';wake()
 })
 layer.addEventListener('pointermove',e=>{
   const v=xy(e)
   if(!drag||!pointers.has(e.pointerId)){
     hover=hit(v.x,v.y);layer.style.cursor=hover>=0?'pointer':'grab';wake();return
   }
   pointers.set(e.pointerId,v)
   if(pointers.size>1){
     tap=null;const [a,b]=pointers.values(),len=hypot(a.x-b.x,a.y-b.y)
     if(pinch>5)zoom(len/pinch)
     pinch=len;return
   }
   if(tap&&hypot(v.x-tap.x,v.y-tap.y)>4)tap=null
   if(!tap)rotate(v.x-px,v.y-py)
   px=v.x;py=v.y
 })
 function up(e){
   const v=xy(e),i=hit(v.x,v.y)
   if(tap&&i>=0&&e.type==='pointerup')opts.pick(i)
   pointers.delete(e.pointerId);tap=null;drag=pointers.size>0;layer.style.cursor='grab'
   if(drag){const q=pointers.values().next().value;px=q.x;py=q.y}
   wake()
 }
 layer.addEventListener('pointerup',up);layer.addEventListener('pointercancel',up)
 layer.addEventListener('pointerleave',()=>{hover=-1;wake()})
 layer.addEventListener('wheel',e=>{
   if(focused&&!e.ctrlKey){e.preventDefault();zoom(Math.exp(-.0016*clamp(e.deltaY,-200,200)))}
 },{passive:false})
 layer.addEventListener('keydown',e=>{
   const step=p.r*.122
   const shortcuts={ArrowLeft:()=>rotate(-step,0),ArrowRight:()=>rotate(step,0),ArrowUp:()=>rotate(0,-step),ArrowDown:()=>rotate(0,step),'+':()=>zoom(1.2),'=':()=>zoom(1.2),'-':()=>zoom(1/1.2),Enter:()=>opts.pick(-1),Home:()=>opts.pick(-1)}
   if(shortcuts[e.key]){e.preventDefault();shortcuts[e.key]()}
 })
 new ResizeObserver(size).observe(host)
 new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible)changed()}).observe(host)
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();useFallback();size()},{once:true})
 size();setPlaces(opts.places)
 const api={setPlaces,zoom,locate,refresh:changed,
  setPaused(v){paused=v;changed()},
  mode(v,i=-1){focused=v;locate(i);drift=!v;phase=0;size()}}
 requestAnimationFrame(()=>host.classList.add('ready'))
 return api
}
})()
