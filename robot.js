/* Joint frames and surfaces from Enactic OpenArm 1.0. This is a model viewer only. */
(function(){
'use strict'
const $=id=>document.getElementById(id)
const panel=$('armPanel'),stage=$('robotStage'),studio=$('studio'),study=$('study'),info=panel.querySelector('.armInfo span')
const app=window.portfolio,txt=(zh,en)=>app.english?en:zh
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
// The last value is the displacement of ONE finger in metres. The two
// prismatic joints have opposite axes and follow the same positive stroke.
const mirror=[-1,-1,-1,1,-1,-1,-1,1]
const neutral=[.3492,.9136,-.5723,1.3385,-.9527,-.3923,1.1253,0]
const initialYaw=-.16,initialPitch=.135,swing=.155
const gripButton=$('studyGrip'),detailButton=$('toggleDetail')
let opener=study
let ready,started=false,visible=false,dead=false,inspecting=false
function fallback(){
 if(dead)return
 dead=true
 const img=document.createElement('img')
 img.src='assets/works/poster.webp';img.alt='OpenArm 1.0'
 stage.replaceChildren(img);stage.removeAttribute('tabindex');stage.removeAttribute('data-label');stage.removeAttribute('aria-label');stage.style.cursor='default'
 studio.hidden=true;panel.querySelector('.armText').hidden=false
 study.hidden=gripButton.hidden=true;$('armTools').hidden=true
 const explain=()=>info.textContent=txt('OpenArm 1.0 · 静态预览','OpenArm 1.0 · Still view')
 explain();document.addEventListener('site:language',explain)
}
async function start(){
 if(started)return
 started=true
 try{
  const [T,data]=await Promise.all([app.load('assets/works/three.min.js','THREE'),app.load('assets/works/openarm.js','openArmData')])
  const canvas=document.createElement('canvas')
  const opts={alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'}
  const gl=canvas.getContext('webgl2',opts)||canvas.getContext('webgl',opts)
  if(!gl){fallback();return}
  const renderer=new T.WebGLRenderer({...opts,canvas,context:gl})
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()},{once:true})
  stage.append(canvas)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.07
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.025,25)
  camera.up.set(0,0,1)

  // Long softboxes are reflected in the dark housing and the milled silver inserts.
  const env=document.createElement('canvas');env.width=1024;env.height=512
  const c=env.getContext('2d')
  c.fillStyle='#131c2b';c.fillRect(0,0,1024,512)
  for(const [x,y,w,h,col] of [
   [0,242,1024,54,'#304468'],[72,14,108,412,'#809ee0'],[78,18,62,416,'#f1f7ff'],
   [225,175,112,290,'#dfecff'],[347,168,12,285,'#ffffff'],[580,35,64,234,'#cedcf9'],
   [740,170,84,169,'#ffffff'],[848,40,34,445,'#a3c4fe'],[0,0,1024,52,'#d7dcf1']
  ]){c.fillStyle=col;c.fillRect(x,y,w,h)}
  const environment=new T.CanvasTexture(env)
  environment.mapping=T.EquirectangularReflectionMapping
  environment.colorSpace=T.SRGBColorSpace
  const pm=new T.PMREMGenerator(renderer)
  scene.environment=pm.fromEquirectangular(environment).texture
  environment.dispose();pm.dispose()
  function light(x,y,z,color,intensity){
   const l=new T.DirectionalLight(color,intensity)
   l.position.set(x,y,z);scene.add(l)
  }
  const fill=new T.HemisphereLight(0xb4ceff,0x607698,.77)
  fill.position.set(0,0,1);scene.add(fill)
  light(2,-3.5,4,0xe7f2ff,3.3)
  light(-1,2.4,2,0x99bbff,4.1)
  light(-2,-3,.9,0x668dff,2.1)
  light(3,1,-1.2,0xcfe0ff,1.5)

  const decode=(str,Type)=>{
   const bytes=atob(str),array=new Uint8Array(bytes.length)
   for(let i=0;i<bytes.length;i++)array[i]=bytes.charCodeAt(i)
   return new Type(array.buffer)
  }
  function geometry(part){
   const g=new T.BufferGeometry()
   const q=decode(part.v,Uint16Array),arr=new Float32Array(q.length)
   for(let i=0;i<q.length;i++)arr[i]=q[i]*part.scale[i%3]+part.offset[i%3]
   g.setAttribute('position',new T.BufferAttribute(arr,3))
   g.setAttribute('normal',new T.BufferAttribute(decode(part.n,Int8Array),3,true))
   g.setIndex(new T.BufferAttribute(decode(part.i,Uint16Array),1))
   return g
  }
  function surface(t,file){
   const trim=t>.55,black=t<.12,grip=file==='finger.dae'&&black
   const column=file==='body_link0.dae'&&t>.8
   const color=column?0x3c4a60:trim?0x9eacc2:grip?0x101728:black?0x101623:0x374152
   return new T.MeshStandardMaterial({color,metalness:trim?.86:grip?.13:.5,roughness:trim?.30:grip?.45:.34,envMapIntensity:trim?.94:1.12})
  }
  const parts={},links={},surfaces={}
  for(const [file,groups] of Object.entries(data.assets))parts[file]=groups.map(p=>[geometry(p),p.t])
  function transform(node,xyz,rpy){
   node.position.set(...xyz)
   node.quaternion.setFromEuler(new T.Euler(...rpy,'ZYX'))
  }
  for(const [id,visuals] of Object.entries(data.links)){
   const link=links[id]=new T.Group()
   link.name=id;surfaces[id]=[]
   for(const [file,scale,xyz,rpy] of visuals){
    const sub=new T.Group()
    transform(sub,xyz,rpy);sub.scale.set(...scale)
    for(const [geometry,t] of parts[file]){
     const mat=surface(t,file)
     sub.add(new T.Mesh(geometry,mat));surfaces[id].push(mat)
    }
    link.add(sub)
   }
  }
  const joints=[]
  for(const joint of data.joints){
   const child=links[joint.child]
   transform(child,...joint.origin)
   links[joint.parent].add(child)
   if(!joint.axis||!joint.limit)continue
   const index=joint.name.includes('finger')?7:Number(joint.name.slice(-1))-1
   joints.push({node:child,initial:child.quaternion.clone(),offset:child.position.clone(),slide:joint.type==='prismatic',
    axis:new T.Vector3(...joint.axis),left:joint.name.includes('_left_'),index,limit:joint.limit})
  }
  scene.add(links.world)
  const base=document.createElement('canvas');base.width=256;base.height=256
  const shadow=base.getContext('2d'),grad=shadow.createRadialGradient(128,128,0,128,128,128)
  grad.addColorStop(0,'rgba(0,3,8,.9)');grad.addColorStop(.3,'rgba(0,3,8,.65)');grad.addColorStop(1,'rgba(0,3,8,0)')
  shadow.fillStyle=grad;shadow.fillRect(0,0,256,256)
  const ground=new T.Mesh(new T.PlaneGeometry(.66,.83),new T.MeshBasicMaterial({map:new T.CanvasTexture(base),transparent:true,depthWrite:false,side:T.DoubleSide}))
  ground.position.set(.05,0,-.002);scene.add(ground)

  // A small, purely visual edition of the atlas, suspended between the grippers.
  const orb=new T.Group()
  orb.position.set(.294,0,.466);scene.add(orb)
  const globeMat=new T.ShaderMaterial({
   uniforms:{land:{value:null},lights:{value:null}},
   vertexShader:'varying vec2 vUV;varying vec3 vN;void main(){vUV=uv;vN=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:
   'varying vec2 vUV;varying vec3 vN;uniform sampler2D land;uniform sampler2D lights;'+
   'void main(){vec3 n=normalize(vN);float f=pow(1.-abs(n.z),1.9);'+
   'vec3 a=texture2D(land,vUV).rgb;float city=pow(texture2D(lights,vUV).r,1.15);'+
   'float daylight=smoothstep(-.3,.9,dot(n,normalize(vec3(-.56,.8,.01))));'+
   'float ground=1.-smoothstep(.03,.36,a.b-a.r);'+
   'vec3 col=mix(vec3(.01,.045,.135),vec3(.04,.15,.31),ground)+daylight*(vec3(.11,.42,.82)+a*ground*.62);'+
   'col+=city*vec3(1.9,1.2,.46)*(1.-.7*daylight)+f*vec3(.43,.89,1.2)+pow(f,3.)*.65;'+
   'gl_FragColor=vec4(col,1.);}'
  })
  const mini=new T.Mesh(new T.SphereGeometry(.094,72,56),globeMat)
  mini.rotation.order='ZXY';mini.rotation.x=Math.PI/2
  mini.visible=false;orb.add(mini)
  const haze=document.createElement('canvas');haze.width=haze.height=256
  const hc=haze.getContext('2d'),glow=hc.createRadialGradient(128,128,0,128,128,128)
  glow.addColorStop(0,'#bedfffef');glow.addColorStop(.43,'#94d9ffba');glow.addColorStop(.48,'#459dff57')
  glow.addColorStop(.63,'#498dfa25');glow.addColorStop(1,'#388dff00')
  hc.fillStyle=glow;hc.fillRect(0,0,256,256)
  const aura=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(haze),transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  aura.scale.setScalar(.427);aura.visible=false;orb.add(aura)
  const lamp=new T.PointLight(0x71bfff,0,.38,1.7);orb.add(lamp)
  const ring=new T.Mesh(new T.TorusGeometry(.121,.00046,8,128),new T.MeshBasicMaterial({color:0xaccfff,transparent:true,opacity:.74}))
  ring.rotation.set(-.44,.27,.1);ring.visible=false;orb.add(ring)
  Promise.all(window.earthMaps.slice(0,2).map(src=>{
   const im=new Image();im.src=src
   return im.decode().then(()=>{
    const map=document.createElement('canvas');map.width=1536;map.height=768
    map.getContext('2d').drawImage(im,0,0,map.width,map.height)
    return new T.CanvasTexture(map)
   })
  })).then(([land,night])=>{
   globeMat.uniforms.land.value=land;globeMat.uniforms.lights.value=night
   mini.visible=aura.visible=ring.visible=true;lamp.intensity=.113;wake()
  }).catch(()=>{orb.visible=false})


  // The v1 visual URDF omits its crank and connecting rods. Draw the pivots
  // as rounded bars, using a 40 mm crank radius and 35 mm connecting rods.
  // Dimensions in this local assembly are millimetres. No CAD meshes are
  // imported for these illustrative parts.
  const toeOffset=45-44.13857269
  function bar(length,width,height,bore){
   const profile=new T.Shape(),r=width/2
   profile.moveTo(0,-r);profile.lineTo(length,-r)
   profile.absarc(length,0,r,-Math.PI/2,Math.PI/2,false)
   profile.lineTo(0,r);profile.absarc(0,0,r,Math.PI/2,1.5*Math.PI,false)
   if(bore)for(const x of [0,length]){
    const hole=new T.Path();hole.absarc(x,0,bore,0,2*Math.PI,true);profile.holes.push(hole)
   }
   return new T.ExtrudeGeometry(profile,{depth:height-.5,curveSegments:18,bevelEnabled:true,bevelThickness:.25,bevelSize:.22,bevelSegments:2})
  }
  const crankGeo=bar(80,15,4.7,0),rodGeo=bar(35,15.1,4.8,6.34)
  function linkage(mount){
   const frame=new T.Group();frame.name="parallel_linkage"
   frame.scale.setScalar(.001);mount.add(frame)
   const metal=new T.MeshStandardMaterial({color:0xa1b2c9,roughness:.27,metalness:.81})
   const gunmetal=new T.MeshStandardMaterial({color:0x5a6e91,roughness:.32,metalness:.78})
   const dark=new T.MeshStandardMaterial({color:0x182133,metalness:.46,roughness:.38})
   function part(parent,geo,mat,x,y,z){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m
   }
   function disk(parent,x,y,z,r,h,mat,n=36){
    const mesh=part(parent,new T.CylinderGeometry(r,r,h,n),mat,x,y,z)
    mesh.rotation.x=Math.PI/2
   }
   const rotor=new T.Group();rotor.name="swivel_rotor";frame.add(rotor)
   disk(rotor,0,0,-.6,17,3.9,gunmetal)
   part(rotor,crankGeo,metal,-40,0,1.01)
   const rods=[]
   for(const sign of [-1,1]){
    disk(rotor,sign*40,0,7.65,4.7,4.9,gunmetal)
    disk(rotor,sign*40,0,12.05,6,4.45,metal)
    disk(rotor,sign*40,0,14.45,3.5,.6,gunmetal)
    disk(rotor,sign*40,0,14.80,1.72,.18,dark,6)
    const rod=part(frame,rodGeo,metal,0,0,9.84);rod.name="swivel_link";rods.push(rod)
   }
   return stroke=>{
    // Intersect two circles in the rail plane to locate one crankpin.
    const x=-18.6,y=17.5+toeOffset+stroke*1000,d=Math.hypot(x,y)
    const phi=Math.atan2(y,x)+Math.acos(clamp((40*40+d*d-35*35)/(80*d),-1,1))
    const px=40*Math.cos(phi),py=40*Math.sin(phi)
    rotor.rotation.z=phi
    rods.forEach((m,i)=>{
     const s=i?1:-1
     m.position.set(px*s,py*s,9.84)
     m.rotation.z=Math.atan2((y-py)*s,(x-px)*s)
    })
   }
  }
  const hand=links.openarm_right_hand
  const crankRight=linkage(hand),crankLeft=linkage(links.openarm_left_hand)
  const contextMeshes=[ground]
  for(const [name,link] of Object.entries(links)){
   // Keep the real hand, carriage and wrist in close-up. Leave its ancestors
   // in the kinematic tree even when their renderable surfaces are hidden.
   if(/^openarm_right_(hand|link7|left_finger|right_finger)$/.test(name))continue
   for(const child of link.children)if(!links[child.name])child.traverse(m=>{if(m.isMesh)contextMeshes.push(m)})
  }
  // Dissolve the stand as a single opaque assembly before turning the
  // camera upright. This keeps hidden surfaces from shining through.
  const surround={value:1}
  for(const m of contextMeshes){
   if(m===ground)continue
   m.material.onBeforeCompile=shader=>{
    shader.uniforms.surround=surround
    shader.fragmentShader='uniform float surround;\n'+shader.fragmentShader.replace(
     '#include <dithering_fragment>','#include <dithering_fragment>\n gl_FragColor *= surround;')
   }
  }
  const gripAz=Math.PI+.45,gripEl=.24
  let macro=false,progress=0,mix=0,inspectMix=0,isolated=false,gy=gripAz,gp=gripEl,gz=1,tgy=gy,tgp=gp,tgz=gz
  let right=neutral.slice(),left=right.map((v,i)=>mirror[i]*v),linked=true,selected=3
  let yaw=initialYaw,pitch=initialPitch,zoom=1,ty=yaw,tp=pitch,tz=zoom,angle=0,frame=0,prev=0
  let stopOrbit=false,drag=null,changed=true,slowFrames=0,pixelBudget=2400000
  const q=new T.Quaternion()
  function pose(){
   for(const j of joints){
    const home=neutral[j.index]*(j.left?mirror[j.index]:1)
    const a=clamp(T.MathUtils.lerp(home,(j.left?left:right)[j.index],inspectMix),...j.limit)
    // Register the inner faces at zero; otherwise the two meshes intersect
    // by ~1.72 mm at the URDF's nominal closed position.
    if(j.slide)j.node.position.copy(j.offset).addScaledVector(j.axis,a+toeOffset*.001)
    else j.node.quaternion.copy(j.initial).multiply(q.setFromAxisAngle(j.axis,a))
   }
   crankRight(right[7]*inspectMix);crankLeft(left[7]*inspectMix)
  }
  function highlight(){
   for(const j of joints){
    const active=inspecting&&j.index===selected&&(linked||!j.left)
    for(const mat of surfaces[j.node.name]){
     mat.emissive.setHex(active?0x306ec8:0x000000);mat.emissiveIntensity=j.slide?(macro?.048:.44):.84
    }
   }
   wake()
  }
  const center=new T.Vector3(),target=new T.Vector3(),dir=new T.Vector3(),up=new T.Vector3(0,0,1),zero=new T.Vector3()
  const aim=new T.Matrix4(),closeView=new T.Quaternion()
  function orient(az,el){
   dir.set(Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el))
   return aim.lookAt(dir,zero,up)
  }
  function render(){
   const radius=Math.max(.886,.997/camera.aspect)/(.57349*zoom)
   const spin=!stopOrbit&&!inspecting?Math.sin(angle)*swing:0
   center.set(.09,0,.403)
   camera.quaternion.setFromRotationMatrix(orient(yaw+spin,pitch))
   let distance=radius
   if(mix>0){
    hand.updateWorldMatrix(true,false)
    target.set(0,0,.032).applyMatrix4(hand.matrixWorld)
    closeView.setFromRotationMatrix(orient(gy,gp)).premultiply(q.setFromRotationMatrix(hand.matrixWorld))
    center.lerp(target,mix)
    camera.quaternion.slerp(closeView,T.MathUtils.smoothstep(mix,.41,.99))
    const detailDistance=Math.max(.193,.215/camera.aspect)/(.57349*gz)
    distance=radius*(1-mix)+detailDistance*mix
   }
   surround.value=1-T.MathUtils.smoothstep(mix,.15,.52)
   ground.material.opacity=surround.value
   if(isolated!==(mix>=.52)){
    isolated=mix>=.52
    for(const mesh of contextMeshes)mesh.visible=!isolated
   }
   camera.position.set(0,0,distance).applyQuaternion(camera.quaternion).add(center)
   orb.visible=inspectMix<1&&mini.visible
   orb.scale.setScalar(Math.max(.001,1-inspectMix))
   lamp.intensity=.113*(1-inspectMix)
   mini.rotation.y=-1.99+angle*.44
   renderer.render(scene,camera)
  }
  function tick(ms){
   frame=0
   if(!visible||dead||document.hidden)return
   const dt=prev?Math.min(.085,(ms-prev)/1000):1/60
   if(!changed&&dt<1/32&&!drag){request();return}
   // Retain sharp stationary views. Reduce fill cost only when animation falls behind.
   if(prev&&dt>.044&&!changed&&pixelBudget>760000){
    if(++slowFrames>6){
     pixelBudget=Math.max(760000,Math.min(pixelBudget*.7,renderer.domElement.width*renderer.domElement.height*.76))
     slowFrames=0;size()
    }
   }else if(dt<.037)slowFrames=0
   prev=ms;changed=false
   const k=app.paused?1:1-Math.exp(-(drag?32:9)*dt)
   yaw+=(ty-yaw)*k;pitch+=(tp-pitch)*k;zoom+=(tz-zoom)*k
   gy+=(tgy-gy)*k;gp+=(tgp-gp)*k;gz+=(tgz-gz)*k
   const aimMix=macro?1:0,aimStudy=inspecting?1:0
   progress=app.paused?aimMix:clamp(progress+(macro?1:-1)*dt/.84,0,1)
   mix=T.MathUtils.smootherstep(progress,0,1)
   if(inspectMix!==aimStudy){
    inspectMix+=(aimStudy-inspectMix)*(app.paused?1:1-Math.exp(-10*dt))
    if(Math.abs(aimStudy-inspectMix)<.001)inspectMix=aimStudy
    pose()
   }
   const idle=!inspecting&&!stopOrbit&&!app.paused
   if(idle)angle+=dt*.37
   render()
   if(idle||progress!==aimMix||inspectMix!==aimStudy||Math.abs(ty-yaw)+Math.abs(tp-pitch)+Math.abs(tz-zoom)+Math.abs(tgy-gy)+Math.abs(tgp-gp)+Math.abs(tgz-gz)>.0001)request()
  }
  function request(){if(!frame&&visible&&!dead)frame=requestAnimationFrame(tick)}
  function wake(){changed=true;request()}
  function size(){
   const w=stage.clientWidth,h=stage.clientHeight
   if(!w||!h)return
   renderer.setPixelRatio(Math.min(2,Math.max(1.25,devicePixelRatio||1),2000/w,1620/h,Math.sqrt(pixelBudget/(w*h))))
   renderer.setSize(w,h,false)
   camera.aspect=w/h;camera.updateProjectionMatrix();wake()
  }
  function freeze(){
   if(!stopOrbit&&!inspecting){const offset=Math.sin(angle)*swing;yaw+=offset;ty+=offset}
   stopOrbit=true
  }
  function rotate(x,y){
   freeze()
   if(macro){tgy-=x;tgp=clamp(tgp+y,-1.28,1.45)}
   else{ty-=x;tp=clamp(tp+y,-.48,1.26)}
   wake()
  }
  // The pointer stays attached to the point picked on the jaw. Project the
  // pointer ray onto its finite slide path so dragging works after orbiting.
  const casting=new T.Raycaster(),mouse=new T.Vector2(),closest=new T.Vector3()
  const jawMeshes=new Map()
  for(const j of joints)if(j.slide&&!j.left){
   j.node.traverse(mesh=>{if(mesh.isMesh)jawMeshes.set(mesh,j)})
  }
  let sliding=null,hoverJaw=null
  function cast(e){
   const r=stage.getBoundingClientRect()
   mouse.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
   casting.setFromCamera(mouse,camera)
  }
  function pick(e){
   if(!macro||mix<.99||e.target.closest('button'))return null
   cast(e)
   const hit=casting.intersectObject(hand,true)[0]
   const joint=hit&&jawMeshes.get(hit.object)
   if(!joint)return null
   const axis=joint.axis.clone().transformDirection(hand.matrixWorld)
   if(Math.abs(axis.dot(casting.ray.direction))>.985)return null
   const low=hit.point.clone().addScaledVector(axis,-right[7])
   const high=low.clone().addScaledVector(axis,joint.limit[1])
   const a=low.clone().project(camera),b=high.clone().project(camera)
   const x=(b.x-a.x)*stage.clientWidth,y=(a.y-b.y)*stage.clientHeight
   const cursor=Math.abs(x)>2*Math.abs(y)?'ew-resize':Math.abs(y)>2*Math.abs(x)?'ns-resize':x*y<0?'nesw-resize':'nwse-resize'
   return {joint,low,high,cursor}
  }
  function hover(hit){
   if(hoverJaw===hit?.joint)return
   hoverJaw=hit?.joint
   stage.style.cursor=hit?hit.cursor:''
   if(macro){
    for(const j of joints)if(j.slide&&!j.left){
     for(const m of surfaces[j.node.name])m.emissiveIntensity=hoverJaw===j?.34:.048
    }
    wake()
   }
  }
  stage.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||e.target.closest('button'))return
   sliding=pick(e);hover(sliding)
   stage.setPointerCapture(e.pointerId)
   drag=[e.clientX,e.clientY,e.pointerId]
  }
  stage.onpointermove=e=>{
   if(!e.isPrimary)return
   if(!drag){
    if(macro&&e.pointerType==='mouse')hover(pick(e))
    return
   }
   if(drag[2]!==e.pointerId)return
   if(sliding){
    cast(e)
    casting.ray.distanceSqToSegment(sliding.low,sliding.high,null,closest)
    rot.value=Math.round(sliding.low.distanceTo(closest)*2000)
    rot.oninput()
   }else{
    const gain=3.8/stage.clientWidth
    rotate((e.clientX-drag[0])*gain,(e.clientY-drag[1])*gain)
   }
   drag=[e.clientX,e.clientY,e.pointerId]
  }
  stage.onpointerleave=()=>{if(!drag)hover(null)}
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{
   if(!drag||drag[2]!==e.pointerId)return
   drag=null;sliding=null;hover(null)
  }
  function home(){
   if(macro){tgy=gripAz;tgp=gripEl;tgz=1}
   else{
    ty=yaw+Math.atan2(Math.sin(initialYaw-yaw),Math.cos(initialYaw-yaw))
    tp=initialPitch;tz=1;angle=0;stopOrbit=false
   }
   wake()
  }
  stage.ondblclick=e=>{if(!e.target.closest('button'))home()}
  $('armOut').onclick=()=>resize(1/1.2)
  $('armIn').onclick=()=>resize(1.2)
  $('armCenter').onclick=home
  stage.onkeydown=e=>{
   const actions={ArrowLeft:()=>rotate(.18,0),ArrowRight:()=>rotate(-.18,0),ArrowUp:()=>rotate(0,.12),ArrowDown:()=>rotate(0,-.12),Home:home,'+':()=>resize(1.1),'=':()=>resize(1.1),'-':()=>resize(1/1.1)}
   if(actions[e.key]){e.preventDefault();actions[e.key]()}
  }
  function resize(factor){
   if(macro)tgz=clamp(tgz*factor,.72,1.8)
   else tz=clamp(tz*factor,.65,2.2)
   wake()
  }
  function detail(enable){
   sliding=null;hover(null)
   if(enable&&!macro){tgy=gripAz;tgp=gripEl;tgz=1}
   macro=enable
   panel.dataset.focus=enable?'grip':'arms'
   detailButton.hidden=!inspecting||selected!==7
   detailButton.textContent=enable?txt('双臂全景','Both arms'):txt('夹爪特写','Close-up')
   studio.querySelector('.note').textContent=enable?
    txt('拖动夹指开合，拖动空白处旋转。','Drag a finger to open or close. Drag the background to orbit.'):
    txt('仅作关节范围示意，未连接实机。','A visual study of the joint ranges. No hardware is connected.')
   highlight()
  }
  detailButton.onclick=()=>detail(!macro)
  const rot=$('jointAngle'),buttons=$('jointButtons')
  const labels=[['肩部 · J1','Shoulder · J1'],['肩部 · J2','Shoulder · J2'],['上臂 · J3','Upper arm · J3'],['肘部 · J4','Elbow · J4'],['前臂 · J5','Forearm · J5'],['腕部 · J6','Wrist · J6'],['腕部 · J7','Wrist · J7'],['夹爪开口','Jaw opening']]
  for(let i=0;i<8;i++){
   const btn=document.createElement('button')
   btn.onclick=()=>choose(i);buttons.append(btn)
  }
  function display(){
   const a=selected===7?Math.round(right[7]*2000):right[selected]
   $('angle').value=selected===7?a+' mm':Math.round(a*180/Math.PI)+'°'
   rot.setAttribute('aria-valuetext',$('angle').value)
   rot.style.setProperty('--range',(a-Number(rot.min))/(Number(rot.max)-Number(rot.min))*100+'%')
  }
  function choose(i,focus=i===7&&inspecting){
   selected=i
   const [low,high]=joints.find(v=>v.index===i&&!v.left).limit
   const linear=i===7,units=linear?2000:1
   rot.min=low*units;rot.max=high*units;rot.step=linear?'1':'0.00001';rot.value=right[i]*units
   for(const [n,b] of [...buttons.children].entries()){
    b.textContent=n===7?txt('夹爪','Grip'):'J'+(n+1)
    b.setAttribute('aria-label',txt(...labels[n]));b.setAttribute('aria-pressed',String(i===n))
   }
   $('jointName').textContent=(linked?'':txt('右臂 · ','Right · '))+txt(...labels[i])
   $('linkPose').setAttribute('aria-pressed',String(linked))
   display()
   detail(focus)
  }
  function apply(){
   if(linked)left=right.map((v,i)=>v*mirror[i])
   pose();display();wake()
  }
  rot.oninput=()=>{right[selected]=rot.valueAsNumber/(selected===7?2000:1);apply()}
  rot.onkeydown=e=>{
   const inc={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageUp:10,PageDown:-10}[e.key]
   if(inc){e.preventDefault();rot.value=rot.valueAsNumber+inc*(selected===7?1:Math.PI/180);rot.oninput()}
  }
  $('linkPose').onclick=()=>{linked=!linked;apply();choose(selected,macro)}
  $('resetPose').onclick=()=>{right=neutral.slice();left=right.map((v,i)=>mirror[i]*v);choose(3);home();apply()}
  function inspect(show,index){
   if(show)freeze()
   inspecting=show
   $('armTools').hidden=!show
   studio.hidden=!show;panel.querySelector('.armText').hidden=show
   if(show){
    choose(index??selected);$('doneStudy').focus({preventScroll:true})
    const bounds=panel.getBoundingClientRect()
    if(innerWidth<=760&&innerHeight>innerWidth){
     window.scrollTo({top:scrollY+bounds.top-$('topbar').getBoundingClientRect().height,behavior:app.paused?'instant':'smooth'})
    }else if(bounds.bottom>innerHeight||bounds.top<64){
     panel.scrollIntoView({block:'center',behavior:app.paused?'instant':'smooth'})
    }
   }else{detail(false);home();opener.focus({preventScroll:true})}
  }
  $('doneStudy').onclick=()=>inspect(false)
  document.addEventListener('site:language',()=>choose(selected,macro))
  document.addEventListener('site:motion',wake)
  document.addEventListener('visibilitychange',wake)
  new ResizeObserver(size).observe(stage)
  pose();size();render()
  ready={inspect,wake}
  if(study.dataset.pending){delete study.dataset.pending;inspect(true,opener===gripButton?7:3)}
 }catch(e){console.warn('OpenArm preview',e);fallback()}
}
for(const btn of [study,gripButton])btn.onclick=()=>{
 opener=btn
 if(ready)ready.inspect(true,btn===gripButton?7:3)
 else{study.dataset.pending='true';start()}
}
// The atlas can cover a section without crossing an IntersectionObserver threshold.
function checkStage(){
 const rect=stage.getBoundingClientRect()
 const was=visible,uncovered=!document.body.classList.contains('lock')
 visible=uncovered&&rect.top<innerHeight&&rect.bottom>0
 if(!started&&uncovered&&rect.top<innerHeight+170&&rect.bottom>-120)start()
 if(visible&&!was)ready?.wake()
}
new IntersectionObserver(checkStage,{rootMargin:'170px'}).observe(stage)
new IntersectionObserver(checkStage).observe(stage)
new MutationObserver(checkStage).observe(document.body,{attributes:true,attributeFilter:['class']})
window.addEventListener('scroll',checkStage,{passive:true})
window.addEventListener('resize',checkStage)
checkStage()
})()
