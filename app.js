import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {home,floors,exterior,site} from './model.js';
import {visit,rooms,blocked,inaccessible,move,player as p,locationName,outdoors} from './walk.js';
import surroundings from './street.js';

const $=s=>document.querySelector(s);
const canvas=$('canvas'), box=$('main'), menu=$('select');
const scene=new T.Scene();
scene.background=new T.Color('#f5f3ef');
scene.add(home);
const skyMap=new T.TextureLoader().load(surroundings,()=>{dirty=true;});
skyMap.colorSpace=T.SRGBColorSpace;
const horizon=new T.CylinderGeometry(34,34,66.76,128,1,true,-Math.PI*.25);
for(let j=0;j<horizon.attributes.uv.count;j++){
  const u=horizon.attributes.uv.getX(j);
  horizon.attributes.uv.setX(j,.25-u);
}
skyMap.wrapS=T.RepeatWrapping;
const panorama=new T.Mesh(horizon,new T.MeshBasicMaterial({map:skyMap,side:T.BackSide}));
panorama.position.set(3,18.79,6);
scene.add(panorama);
const gate=home.getObjectByName('Sectional gate');
const entry=home.getObjectByName('Street door');
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const sky=new T.HemisphereLight(0xfffaf0,0xffedd9,1.82);
const sun=new T.DirectionalLight(0xfff4df,1.9);
sun.position.set(8.5,14,10);
sun.target.position.set(3.5,0,4);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-8,right:8,bottom:-8,top:8,near:.1,far:40});
sun.shadow.normalBias=.018;
sun.shadow.bias=-.00018;
const fill = new T.DirectionalLight(0xe1efff,.84);
fill.position.set(-4,6,-3);
const local = new T.PointLight(0xffe5ba,0,5);
scene.add(sky,sun,sun.target,fill,local);
home.traverse(o=>{
  if(o.isMesh) {o.castShadow=!o.material.transparent; o.receiveShadow=true;}
});
const orbitCam=new T.OrthographicCamera(-5,5,5,-5,.05,80);
const eye=new T.PerspectiveCamera(72,1,.035,100);
const controls=new OrbitControls(orbitCam,canvas);
controls.maxPolarAngle=1.49;
controls.minZoom=.55; controls.maxZoom=10;
const composer=new EffectComposer(renderer);
const base=new RenderPass(scene,orbitCam);
const ao=new GTAOPass(scene,orbitCam,640,480,undefined,{radius:.53,thickness:.62,samples:16},{radius:5});
const interiorAO=new GTAOPass(scene,eye,640,480,undefined,{radius:.54,thickness:.43,samples:16},{radius:5});
interiorAO.enabled=false;
composer.addPass(base);
composer.addPass(ao);
composer.addPass(interiorAO);
composer.addPass(new OutputPass());
const titles=['Гараж и котельная','Кухня-гостиная','Спальня и детская','Три этажа'];
const descriptions=['Прихожая · Лестница на второй этаж','Санузел с душем · Лестница на третий этаж','Гардеробная · Санузел с ванной · Выход на мансарду','Общий вид в разрезе'];
let mode=0,level=1,dirty=true,drag=null,previous=0,autoLook=false;
let doorAmount=0,gateAmount=0,moving=false;
const keys=new Set();
const walk=()=>mode===2;
const outside=()=>walk() && p.h===0 && outdoors(p.x,p.z);
const setPressed=(selector,value)=>[...$(selector).children].forEach((btn,i)=>btn.setAttribute('aria-pressed',i===value));
function caption(){
  const i=walk()?Math.round(p.h/3):level;
  setPressed('#levels',outside()||walk()&&i===3?-1:i);
  setPressed('#modes',outside()?3:mode);
  $('#number').textContent=outside()?'ТАУНХАУС':i===3?(walk()?'МАНСАРДА':'ОБЗОР'):`ЭТАЖ 0${i+1}`;
  $('#title').textContent=walk()?locationName():titles[level];
  $('#info').textContent=descriptions[level];
}
function resize(){
  const w=box.clientWidth,h=box.clientHeight,aspect=w/h;
  renderer.setSize(w,h,false);
  composer.setSize(w,h);
  eye.aspect=aspect;eye.updateProjectionMatrix();
  const top=mode===1;
  const size=Math.max(level===3?17:level===0?13.7:top?9.85:11.65,(level===3?12:top?8.3:11.6)/aspect);
  orbitCam.top=size/2;orbitCam.bottom=-size/2;
  orbitCam.right=size*aspect/2;orbitCam.left=-orbitCam.right;
  orbitCam.updateProjectionMatrix();
  dirty=true;
}
function overview(){
  const top=mode===1, all=level===3;
  controls.target.set(3.46,all?4.46:level*3+.76,level===0?5.24:4.1);
  orbitCam.position.copy(controls.target).add(top?new T.Vector3(0,20,.0001):all?new T.Vector3(9,8,17):new T.Vector3(level===2?-5:5.1,18,11.9));
  orbitCam.zoom=1; controls.update(); resize();
}
const upper=new Set(['front','right','inner','left','back','core']);
function visibility(){
  exterior.visible=site.visible=panorama.visible=walk();
  scene.background.set(walk()?'#5f9cd2':'#f5f3ef');
  const direction=orbitCam.position.clone().sub(controls.target).normalize();
  const sides={front:direction.z,right:direction.x,back:-direction.z,left:-direction.x};
  for(const [i,f] of floors.entries()){
    f.visible=walk() || level===3 || i===level;
    f.traverse(o=>{
      if(upper.has(o.name)) o.visible=walk() || (o.name==='inner'?false:o.name==='core'?mode!==1 && level!==2:sides[o.name]<.12);
      if(o.name==='Ceiling') o.visible=walk();
      if(o.name==='Leaf') o.visible=!walk() || o.parent.name==='front';
      if(o.name==='Attic') o.visible=walk() || level===3;
      if(o.name==='Return') o.visible=walk() || level===3 || i===0;
    });
  }
  // A floor view shows the descending flight below the cut as well.
  for(const short of lowerFlights) short.visible=!walk() && level===short.userData.level;
}
const lowerFlights=floors.slice(0,2).map((f,i)=>{
  const g=new T.Group();
  g.add(f.getObjectByName('Return').clone());
  g.add(f.getObjectByName('Landing').clone());
  const side = new T.Mesh(new T.BoxGeometry(.2,3,4.29),f.getObjectByName('wall').material);
  side.position.set(7.04,1.5,2.125);g.add(side);
  const back=new T.Mesh(new T.BoxGeometry(2.66,3,.18),side.material);
  back.position.set(5.61,1.5,-.09);g.add(back);
  g.position.y=i*3; g.userData.level=i+1; scene.add(g);
  return g;
});
const markers=[
  [0,4.89,8.05],[1,1.88,4.7],[2,6.27,7.15],[3,6.24,2.33],
  [4,2.03,6.18],[5,1.88,2.28],[6,5.66,7.08],[7,6.24,2.33],
  [8,1.81,6.2],[9,5.64,6.59],[10,3.07,1.91],[11,1.07,1.15],[12,6.24,2.33]
].map(([id,x,z])=>{
  const [name,floor]=rooms[id],button=document.createElement('button');
  button.className='label';
  button.textContent=name.replace('Санузел с душем','Душ · WC').replace('Санузел с ванной','Ванна · WC').replace('Лестница на ','↑ ');
  button.hidden=true;
  button.onclick=()=>choose(2,floor,id);
  box.append(button);
  return {button,floor,point:new T.Vector3(x,floor*3,z)};
});
function labels(){
  for(const {button,floor,point} of markers){
    button.hidden=mode!==1 || floor!==level;
    if(button.hidden)continue;
    const v=point.clone().project(orbitCam);
    button.style.left=`${(1+v.x)*50}%`;
    button.style.top=`${(1-v.y)*50}%`;
  }
}
function choose(m,l,index){
  mode=m;level=l;keys.clear();drag=null;menu.value='';
  document.body.classList.toggle('walking',walk());
  controls.enabled=!walk(); controls.enableRotate=mode===0;
  setPressed('#modes',mode);
  if(walk()){
    visit(index??[0,4,8][level]);
    autoLook=index===14;
    $('#tip').textContent='WASD — идти · Зажмите мышь для обзора · Дверь и ворота откроются при подходе · Esc — 3D';
  }else{
    $('#tip').textContent=mode===1?'Нажмите на название комнаты, чтобы войти':'Перетаскивание — обзор · Колесо — масштаб · Правая кнопка — сдвиг';
    overview();
  }
  renderer.shadowMap.enabled=!walk();
  base.camera=walk()?eye:orbitCam;
  ao.enabled=!walk(); interiorAO.enabled=walk();
  sky.intensity=walk()?1.56:1.82;sun.intensity=walk()?1.24:1.9;
  local.intensity=walk()?3.4:0;
  caption();visibility();dirty=true;
}
[...$('#levels').children].forEach((btn,i)=>btn.onclick=()=>choose(i===3||outside()?0:mode,i));
[...$('#modes').children].forEach((btn,i)=>btn.onclick=()=>i===3?choose(2,0,14):choose(i,Math.min(level,2)));
rooms.forEach(([name,i,x,z],id)=>menu.add(new Option(`${outdoors(x,z)?'Дом':i===3?'М':i+1} · ${name}`,id)));
menu.onchange=()=>{if(menu.value!==''){const id=Number(menu.value);menu.blur();choose(2,Math.min(2,rooms[id][1]),id);}};
[...$('#zoom').children].forEach((btn,i)=>btn.onclick=()=>{
  if(i===2) return overview();
  orbitCam.zoom=T.MathUtils.clamp(orbitCam.zoom*(i?.8:1.25),.55,10);
  orbitCam.updateProjectionMatrix();dirty=true;
});
controls.addEventListener('change',()=>{dirty=true;});
canvas.addEventListener('pointerdown',e=>{
  if(!walk()) return;
  canvas.setPointerCapture(e.pointerId);
  drag=[e.clientX,e.clientY];
});
canvas.addEventListener('pointermove',e=>{
  if(!drag) return;
  if(Math.abs(e.clientY-drag[1])>1)autoLook=false;
  p.yaw-=(e.clientX-drag[0])*.005;
  p.pitch=T.MathUtils.clamp(p.pitch-(e.clientY-drag[1])*.005,-1.36,1.36);
  drag=[e.clientX,e.clientY];dirty=true;
});
canvas.onlostpointercapture=()=>drag=null;
window.onkeydown=e=>{
  if(e.target===menu)return;
  if(e.code==='Escape' && walk()) return choose(0,level);
  if(!walk() || !/^(Key[WASD]|Arrow(Left|Right|Up|Down))$/.test(e.code))return;
  e.preventDefault();keys.add(e.code);
};
window.onkeyup=e=>keys.delete(e.code);
window.onblur=()=>{keys.clear();drag=null;};
for(const btn of $('#pad').children){
  btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);keys.add(btn.dataset.key);};
  btn.onlostpointercapture=()=>keys.delete(btn.dataset.key);
}
function updateWalk(dt){
  const held=(...codes)=>Number(codes.some(k=>keys.has(k)));
  const f=held('KeyW','ArrowUp')-held('KeyS','ArrowDown'), r=held('KeyD')-held('KeyA');
  p.yaw+=dt*1.9*(held('ArrowLeft')-held('ArrowRight'));
  const d=dt*3.68/Math.max(1,Math.hypot(f,r)), s=Math.sin(p.yaw), c=Math.cos(p.yaw);
  move(d*(r*c-f*s),d*(-r*s-f*c));
  if(autoLook){
    p.pitch=-.09+.382*T.MathUtils.smoothstep(p.z,10.4,20.94);
    if(!outside())autoLook=false;
  }
  const nearEntry=p.h===0 && Math.abs(p.x-4.95)<.96 && Math.abs(p.z-9.05)<1.52;
  const nearGate=p.h===0 && p.x<3.84 && Math.abs(p.z-8.41)<2.16;
  doorAmount=T.MathUtils.damp(doorAmount,Number(nearEntry),12,dt);
  gateAmount=T.MathUtils.damp(gateAmount,Number(nearGate),6,dt);
  moving=Math.abs(doorAmount-Number(nearEntry))>.001||Math.abs(gateAmount-Number(nearGate))>.001;
  entry.rotation.y=doorAmount*Math.PI*.5;
  gate.scale.y=1-.995*gateAmount;gate.position.y=2.42*gateAmount;
  eye.position.set(p.x,p.h+1.59-(outside()?.049:0),p.z);
  eye.rotation.set(p.pitch,p.yaw,0,'YXZ');
  local.position.copy(eye.position);local.position.y+=.75;
  local.intensity=outside()?0:3.4;
  renderer.shadowMap.enabled=outside();
  sky.intensity=outside()?1.75:1.56;
  sun.intensity=outside()?2.35:1.24;
  level=Math.min(2,Math.round(p.h/3));
  if($('#title').textContent!==locationName() || p.flight!==null) caption();
}
function render(now){
  const dt=Math.min((now-previous)/1000,.09);previous=now;
  if(dirty||keys.size||moving){
    dirty=false;
    if(walk())updateWalk(dt);
    else {moving=false;visibility();}
    composer.render();
    labels();
  }
  requestAnimationFrame(render);
}
new ResizeObserver(resize).observe(box);
if(location.hash==='#entry') choose(2,0,0);
else if(location.hash==='#plan') choose(0,1);
else choose(2,0,14);
render(0);
// Export the complete assembly, independently of the active cutaway.
window.exportHome=async()=>{
  const copy=home.clone();
  copy.traverse(o=>o.visible=true);
  copy.getObjectByName('Street door').rotation.y=0;
  const closedGate=copy.getObjectByName('Sectional gate');
  closedGate.position.y=0;closedGate.scale.y=1;
  return new GLTFExporter().parseAsync(copy,{binary:true,onlyVisible:false});
};
window.testRoute=()=>{
  const hits=rooms.filter(([,i,x,z])=>blocked(i,x,z)).map(r=>r[0]);
  const saved={...p};
  visit(14);
  move(0,8.52-p.z);
  if(locationName()!=='Прихожая')hits.push('Street entrance');
  move(0,7.95-p.z); move(6.01-p.x,0);
  if(locationName()!=='Котельная' || !blocked(0,6.355,5.82)) hits.push('Boiler entrance');
  visit(14);
  move(3.18-p.x,0);move(0,7.72-p.z);
  if(locationName()!=='Гараж')hits.push('Garage entrance');
  move(0,4);
  if(!outside())hits.push('Garage exit');
  visit(3);
  const path=[];
  for(let i=0;i<3;i++){
    const first=floors[i].getObjectByName('Flight');
    const last=floors[i].getObjectByName('Return');
    if(first.children[0].position.x<5.6 || last.children[0].position.x>5.6) hits.push(`Stair ${i+1}`);
    move(6.24-p.x,0); move(0,.75-p.z); move(-1.3,0); move(0,4);
    path.push(p.h);
  }
  for(let i=0;i<3;i++){
    move(4.94-p.x,0); move(0,.75-p.z); move(1.3,0); move(0,4);
    path.push(p.h);
  }
  Object.assign(p,saved);
  return {hits:hits.concat(inaccessible()),path};
};
