import {Box3, MathUtils} from 'three';
import {floors,home} from './model.js';

// Entrance presets: level, x, z and a point to look towards.
export const rooms = [
  ['Прихожая',0,4.92,8.52,4.99,4.2],
  ['Гараж',0,3.47,7.86,1.63,3.52],
  ['Котельная',0,6.167,6.22,6.44,8.6],
  ['Лестница на 2 этаж',0,6.24,5.36,6.24,1],
  ['Гостиная',1,3.38,4.82,1.45,6.53],
  ['Кухня-студия',1,2.93,4.62,1.61,1.68],
  ['Санузел с душем',1,5.27,7.91,5.94,6.07],
  ['Лестница на 3 этаж',1,6.24,5.28,6.24,1],
  ['Спальня',2,3.152,7.364,1.62,5.87],
  ['Детская',2,4.938,5.681,5.79,7.47],
  ['Гардеробная',2,2.674,2.88,3.293,1.31],
  ['Санузел с ванной',2,1.593,2.885,.921,.86],
  ['Лестница на мансарду',2,6.24,4.981,6.24,1],
  ['Площадка мансарды',3,4.94,5.02,4.94,1],
  ['С улицы',0,4.95,20.94,4.95,8.6,.292],
  ['Боковой фасад',0,15.96,14.09,6.07,5.64,.285],
  ['Перед входом',0,4.95,12.18,4.95,8.6,-.035],
  ['Вид из окна',1,2.95,7.58,2.95,13,-.086]
];
const rad = .155;
const stairs = new Set(['Flight','Return','Landing','Attic','Ceiling','Street door','Sectional gate']);
home.updateMatrixWorld(true);
const obstacles = floors.map((level,i)=>{
  const boxes=[];
  function add(o) {
    if(stairs.has(o.name)||o.name==='Leaf') return;
    if(o.isMesh){
      const {min,max}=new Box3().setFromObject(o);
      if(max.y>i*3+.20 && min.y<i*3+1.79) boxes.push([min.x-rad,min.z-rad,max.x+rad,max.z+rad]);
    }
    o.children.forEach(add);
  }
  add(level);
  return boxes;
});
export const player={x:0,z:0,h:0,yaw:0,pitch:0,flight:null};
export function visit(index){
  const [,level,x,z,X,Z,pitch]=rooms[index];
  Object.assign(player,{x,z,h:level*3,yaw:Math.atan2(x-X,z-Z),pitch:pitch??(level===3?-.47:-.17),flight:null});
}
export function outdoors(x,z) {
  return x>7.49 || z>9.21;
}
function yardBlocked(x,z){
  if(x<.04 || x>17.25 || z<.15 || z>24.43)return true;
  if(x<7.69 && z<9.44 && !(x>4.65 && x<5.26) && !(x>.72 && x<3.26))return true;
  return (x>7.54 && x<11.36 && z>7.13 && z<9.6)
    || (x>7.45 && x<11.39 && z>14.3 && z<16.04)
    || (x>10.16 && x<11.45 && z<11.07);
}
export function blocked(i,x,z) {
  if(i===3) return x<4.47 || x>6.71 || z>5.19 || (z<4.4 && x>5.44);
  if(i===0){
    if(outdoors(x,z))return yardBlocked(x,z);
    if(z>8.31-rad && x<4.28 && (x<.72 || x>3.26))return true;
    if(z>8.95-rad && x>=4.28 && (x<4.65 || x>5.26))return true;
  }
  if(x<rad || x>(i===2?6.9:6.94)-rad || z<rad || (i>0 && z>8.33-rad)) return true;
  return obstacles[i].some(([l,t,r,b])=>x>l && x<r && z>t && z<b);
}
// Check room connectivity on a 5 cm grid from each stair exit.
export function inaccessible(){
  const failed=[];
  for(let i=0;i<3;i++){
    const seen=new Set(), todo=[[i?99:125,95]];
    while(todo.length) {
      const [x,z]=todo.pop(), k=x+z*400;
      if(seen.has(k) || (x>85 && z<85) || blocked(i,x/20,z/20))continue;
      seen.add(k);
      todo.push([x-1,z],[x+1,z],[x,z-1],[x,z+1]);
    }
    for(const [name,n,x,z] of rooms) if(i===n && !seen.has(Math.round(x*20)+Math.round(z*20)*400)) failed.push(name);
  }
  return failed;
}
// The same footprint is shared by successive flights. Remember which pair
// was entered until the walker exits through its bottom or top landing.
function step(x,z) {
  const p=player, i=Math.round(p.h/3);
  const core=x>4.28 && x<7.05 && z<4.24;
  const right=x>=5.6;
  if(core){
    const flight=p.flight ?? (right?i:i-1);
    if(flight<0 || flight>2 || x<4.45 || x>6.73 || z<rad || (z>1.06 && Math.abs(x-5.6)<.235)) return;
    p.flight=flight;
    const progress=MathUtils.clamp((4.24-z)/2.99,0,1);
    p.h=flight*3+(right?progress:2-progress)*1.5;
  }else{
    if(p.flight!==null && z<4.24) return;
    if(blocked(i,x,z)) return;
    p.h=i*3; p.flight=null;
  }
  p.x=x; p.z=z;
}
export function move(dx,dz){
  const n=Math.ceil(Math.hypot(dx,dz)/.045);
  for(let i=0;i<n;i++) {
    step(player.x+dx/n,player.z);
    step(player.x,player.z+dz/n);
  }
}
export function locationName(){
  const {x,z,h,flight}=player, i=Math.round(h/3);
  if(!i && outdoors(x,z))return x>7.49 && z<12?'Боковой фасад':'Улица';
  if(flight!==null) return ['Лестница 1 → 2','Лестница 2 → 3','Лестница на мансарду'][flight];
  if(i===0) return x<4.1?'Гараж':x>5.54 && z>5.82?'Котельная':'Прихожая';
  if(i===1) return z<4.70 && x<3.9?'Кухня-студия':z>5.64 && x>4.38?'Санузел с душем':'Гостиная';
  if(i===2) return z<3.21?(x<2.25?'Санузел с ванной':'Гардеробная'):z>5.33?(x<4.16?'Спальня':'Детская'):'Холл';
  return 'Площадка мансарды';
}
