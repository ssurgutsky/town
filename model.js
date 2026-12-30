import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildExterior } from './outside.js';

// Metres. x goes right on the survey, z toward the facade, y upwards.
// Boxes and cylinders are placed by their bottom face.
const pi = Math.PI, q = pi / 2, H = 2.8, rise = 3, split = .62;
const dims = [
  { w: 6.94, d: 8.31, a: 3.90, b: 4.28, s: 4.26 },
  { w: 6.94, d: 8.34, a: 3.88, b: 4.28, s: 4.26 },
  { w: 6.90, d: 8.33, a: 3.85, b: 4.28, s: 4.20 }
];
let seed = 10;
const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rand() * a.length)];
function texture(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  paint(ctx, size);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function grain(c, n, amount) {
  const im = c.getImageData(0, 0, n, n);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = (rand() - .5) * amount;
    for (let j = 0; j < 3; j++) im.data[i + j] += v;
  }
  c.putImageData(im, 0, 0);
}
function oak(c, n, planks) {
  c.fillStyle = '#795c43';
  c.fillRect(0, 0, n, n);
  const width = n / (planks ? 14 : 1);
  for (let x = 0; x < n - .01; x += width) {
    const length = planks ? n * .5 : n;
    for (let y = planks ? -length * rand() : 0; y < n; y += length) {
      c.save();
      c.beginPath(); c.rect(x, y, width - (planks ? 1 : 0), length - (planks ? 1 : 0)); c.clip();
      c.fillStyle = `hsl(${31 + rand() * 4} 41% ${planks ? 64 + rand() * 12 : 67}%)`;
      c.fillRect(x, y, width, length);
      for (let k = 0; k < width * 1.6; k++) {
        const u = x + rand() * width;
        c.strokeStyle = rand() < .5 ? '#65401b24' : '#ffedcc38';
        c.lineWidth = rand() * 2;
        c.beginPath(); c.moveTo(u, y);
        c.bezierCurveTo(u + 6, y + length * .35, u - rand() * 13, y + length * .63, u, y + length); c.stroke();
      }
      c.restore();
    }
  }
  grain(c, n, 15);
}
const wood = texture(512, (c,n) => oak(c,n,false));
const parquet = texture(1024, (c,n) => oak(c,n,true));
const weave = texture(256, (c,n) => {
  c.fillStyle = '#eceae7'; c.fillRect(0,0,n,n); grain(c,n,55);
  c.fillStyle = '#77523422';
  for (let i = 0; i < n; i += 4) { c.fillRect(i,0,1,n); c.fillRect(0,i,n,1); }
});
const stone = texture(512, (c,n) => {
  c.fillStyle = '#dfd9ce'; c.fillRect(0,0,n,n);
  for (let i = 0; i < 8500; i++) {
    c.fillStyle = pick(['#b4a38d66','#938b8366','#ffffff99']);
    c.fillRect(rand()*n, rand()*n, rand()*4, rand()*3);
  }
  grain(c,n,14);
  c.strokeStyle = '#aca49b'; c.lineWidth = 2; c.strokeRect(0,0,n,n);
});
const mats = {};
function mat(name, color, map = null, extra = {}) {
  mats[name] = new T.MeshStandardMaterial({name, color, map, roughness:.78, ...extra});
}
for (const [name, color] of Object.entries({
  wall:'#f5efe4', chalk:'#fffaf1', trim:'#e1d7c6', base:'#ad9d89', earth:'#ae5941',
  ink:'#262726', jet:'#121719', iron:'#3e4140', clay:'#c67450', pink:'#deb297',
  moss:'#707e69', pine:'#304c41', sage:'#a6b098', olive:'#69773a', leaf:'#476d45',
  lime:'#91a153', sand:'#d0b48b', brass:'#c89b52', ochre:'#d49b47',
  mirror:'#a6bcbb', sky:'#859ca2', porcelain:'#fdfbf5', book:'#914632'
})) mat(name,color);
mats.brass.metalness = .37;
mat('oak','#ffffff',wood); mat('nut','#916648',wood); mat('smoke','#795949',wood);
mat('floor','#fff9ed',parquet); mat('tile','#fdfbf8',stone);
mat('glass','#bcdedf',null,{transparent:true,opacity:.23,depthWrite:false,roughness:.18});
mat('frost','#b6c8ce',null,{transparent:true,opacity:.83,depthWrite:false});
mat('frame','#f7f8f8'); mat('coffee','#422e2b'); mat('steel','#303337');
mat('gate','#563e36',null,{roughness:.38,metalness:.22});
mat('redTank','#a13429',null,{roughness:.34,metalness:.22});
mat('light','#fff1c7',null,{emissive:0xffd497,emissiveIntensity:.55});
for (const [n,col] of Object.entries({linen:'#f2e8d8', flax:'#ddc9aa', cream:'#fffdf9', green:'#798871', rust:'#c06c4c', gold:'#d79d54', teal:'#435e59'})) mat(n,col,weave);

export const home = new T.Group();
home.name = 'Apartment 10';
const geo = new Map();
let parent = home;
function group(name, x, z, yaw, build, y = 0) {
  const prev = parent, g = new T.Group();
  g.name = name; g.position.set(x,y,z); g.rotation.y = yaw;
  prev.add(g); parent = g; build(); parent = prev;
  return g;
}
function part(key, make, x, z, y, m) {
  if (!geo.has(key)) geo.set(key,make());
  const obj = new T.Mesh(geo.get(key),mats[m]);
  obj.position.set(x,y,z); obj.name = m;
  parent.add(obj); return obj;
}
function b(x,z,y,w,d,h,m,r=0) {
  const uv = m === 'floor' ? 2.8 : m === 'tile' ? .6 : 0;
  const obj = part(r || uv ? `b${[w,d,h,r,uv]}` : 'cube', () => {
    if (r) return new RoundedBoxGeometry(w,h,d, r > .045 ? 3 : 1,r);
    if (!uv) return new T.BoxGeometry();
    const g = new T.BoxGeometry(w,h,d), a = g.attributes.uv;
    for (let i=0;i<a.count;i++) {
      const face = Math.floor(i/8);
      a.setXY(i,a.getX(i)*(face===0?d:w)/uv, a.getY(i)*(face===1?d:h)/uv);
    }
    return g;
  }, x,z,y+h/2,m);
  if (!r && !uv) obj.scale.set(w,h,d);
  return obj;
}
function cyl(x,z,y,r,h,m,top=r) {
  const ratio = Math.round(top/r*100)/100;
  const obj = part('c'+ratio,()=>new T.CylinderGeometry(ratio,1,1,32),x,z,y+h/2,m);
  obj.scale.set(r,h,r); return obj;
}
function ball(x,z,y,w,d,h,m) {
  const obj = part('sphere',()=>new T.SphereGeometry(.5,20,14),x,z,y,m);
  obj.scale.set(w,h,d); return obj;
}
function rod(x,z,y,X,Z,Y,r,m) {
  const dir = new T.Vector3(X-x,Y-y,Z-z), len = dir.length();
  const obj = cyl((x+X)/2,(z+Z)/2,(y+Y-len)/2,r,len,m);
  obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
}
const signs = [-1,1];
const books = ['earth','pine','ochre','ink','sky','chalk','sand','book'];
function stack(x,z,y,n=3) {
  for(let i=0;i<n;i++) b(x,z,y+i*.04,.24,.17,.038,pick(books)).rotation.y = rand()*.46-.23;
}
function vase(x,z,y,k=1,m='chalk') {
  ball(x,z,y+.14*k,.27*k,.27*k,.31*k,m);
  cyl(x,z,y+.23*k,.082*k,.13*k,m,.064*k);
  cyl(x,z,y+.36*k,.049*k,.002,'iron');
}
function plant(x,z,y=0,k=1,m='chalk') {
  group('Plant',x,z,0,()=>{
    cyl(0,0,0,.145,.35,m,.205); cyl(0,0,.336,.192,.017,'smoke');
    for(let i=0;i<17;i++) {
      const a = i*2.4, u = Math.cos(a), v = Math.sin(a);
      const t = .14+rand()*.19, h = .55+rand()*.64;
      rod(0,0,.34,u*t,v*t,h,.008,'leaf');
      const leaf = ball(u*(t+.075),v*(t+.075),h+.055,.16,.055,.35,pick(['leaf','pine','olive','lime']));
      leaf.rotation.set(0,-a,-.72-rand()*.82,'YXZ');
    }
  },y).scale.setScalar(k);
}
function art(x,z,y,w,h,yaw,variant=0) {
  group('Print',x,z,yaw,()=>{
    b(0,0,0,w,.046,h,'nut');
    b(0,.026,.022,w-.044,.012,h-.044,'chalk');
    b(0,.034,h*.10,w*.8,.006,h*.80,variant?'sage':'trim');
    ball(w*.13,.041,h*.66,w*.37,.007,w*.37,variant?'chalk':'clay');
    for (let i=0;i<3;i++) {
      const r = (.23-i*.041)*w, u = (i-1)*w*.16;
      const top = h*(.48-.079*i);
      ball(u,.05+i*.009,top,r*2,.008,r*2,['pine','sand','earth'][i]);
      b(u,.05+i*.009,.1*h,r*2,.007,top-.1*h,['pine','sand','earth'][i]);
    }
  },y);
}
function lamp(x,z,y=0,tall=false) {
  const h = tall?1.38:.31;
  cyl(x,z,y,.14,.025,'brass'); cyl(x,z,y,.017,h,'brass');
  if (!tall) ball(x,z,y+.14,.17,.17,.23,'earth');
  cyl(x,z,y+h-.04,tall?.257:.17,tall?.32:.21,'light',tall?.19:.12);
}
function rug(x,z,w,d,m='flax') {
  b(x,z,.004,w,d,.018,m,.009);
  for(const s of signs) for(const n of [.08,.115]) {
    b(x,z+s*(d/2-n),.022,w-.12,.014,.002,'linen');
    b(x+s*(w/2-n),z,.022,.014,d-.12,.002,'linen');
  }
  for(let i=-w/2+.04;i<w/2;i+=.052) for(const s of signs) b(x+i,z+s*(d/2+.022),.009,.027,.05,.008,m);
}
function couch(x,z,yaw,w,count,m='linen',chaise=false) {
  group('Seating',x,z,yaw,()=>{
    const unit = (w-.34)/count;
    b(0,0,.07,w-.1,.83,.17,'nut',.035);
    b(0,0,.15,w,.96,.235,m,.075);
    b(0,-.38,.31,w-.12,.22,.53,m,.075);
    for (const s of signs) b(s*(w/2-.098),0,.24,.196,.98,.42,m,.08);
    for(let i=0;i<count;i++) {
      const u = (i-(count-1)/2)*unit;
      if (i===0 && chaise) b(u,.82,.095,unit,.84,.26,m,.07);
      b(u,i===0 && chaise?.53:.12,.304,unit-.01,i===0 && chaise?1.56:.77,.19,m,.085);
      b(u,-.225,.418,unit-.012,.236,.52,m,.099).rotation.x = -.17;
    }
    for (const s of signs) {
      if (count===1 && s===1) continue;
      const p = b(s*(w/2-.387),.02,.48,.42,.175,.425,s===1?'green':'rust',.083);
      p.rotation.set(-.28,-s*.42,s*.17);
    }
  });
}
function coffee(x,z,r) {
  cyl(x,z,.025,r*.58,.32,'nut',r*.43);
  cyl(x,z,.345,r,.055,'oak');
  stack(x+.1,z,.4,2); vase(x-.16,z-.08,.4,.54,'earth');
}
function chair(x,z,yaw,m='green') {
  group('Dining chair',x,z,yaw,()=>{
    for (const s of signs) for (const t of signs) rod(.2*s,.21*t,0,.15*s,.14*t,.44,.023,'nut');
    b(0,0,.42,.47,.45,.08,m,.038);
    for(const s of signs) rod(.18*s,-.18,.42,.191*s,-.231,.8,.02,'nut');
    b(0,-.225,.658,.49,.085,.215,m,.041).rotation.x=-.13;
  });
}
function media(x,z,yaw,w) {
  group('Media',x,z,yaw,()=>{
    b(0,.23,.09,w,.46,.38,'nut',.018);
    for(let i=0;i<4;i++) b((i-1.5)*w/4,.463,.115,w/4-.012,.035,.33,'oak');
    b(0,.084,.72,1.44,.075,.84,'ink',.026);
    b(0,.126,.746,1.386,.011,.788,'jet');
    b(0,.26,.48,.86,.113,.072,'iron',.02);
    plant(w/2-.2,.22,.47,.38); stack(-w/2+.21,.24,.47,2);
  });
}
function shelves(x,z,yaw,w) {
  group('Library',x,z,yaw,()=>{
    b(0,.035,0,w,.065,2.48,'nut');
    for(let i=0;i<=3;i++) b(w*(i/3-.5),.18,0,.042,.36,2.48,'oak');
    b(0,.18,0,w,.325,.55,'moss');
    for(let i=0;i<6;i++) b(w*(i-2.5)/6,.354,.04,w/6-.01,.035,.51,'sage');
    for(let i=0;i<6;i++) {
      const y = .55+i*.38;
      b(0,.185,y,w,.37,.03,'oak');
      if(i===5) break;
      for(let j=0;j<3;j++) {
        const u = (j-1)*w/3;
        if((i+j)%4===0) vase(u,.2,y+.03,.84,j===0?'chalk':'earth');
        else if((i*3+j)%5===0) plant(u,.19,y+.03,.235);
        else if((i+j)%3===0) stack(u,.21,y+.03,5);
        else for(let a=0;a<Math.min(10, Math.floor((w/3-.1)/.057));a++) {
          b(u-w/6+.071+a*.057,.19,y+.03,.052,.218,.19+rand()*.13,pick(books));
        }
      }
    }
  });
}

function radiator(x,z,yaw,w,h=.39) {
  group('Radiator',x,z,yaw,()=>{
    const n=Math.round(w/.083);
    for(const y of [.14,.1+h-.04]) rod(-w/2,0,y,w/2,0,y,.021,'trim');
    for(let i=0;i<n;i++) b((i-(n-1)/2)*w/n,0,.1,w/n-.008,.102,h,'frame',.009);
    for(const s of signs) cyl(s*(w/2-.056),0,0,.012,.16,'frame');
  });
}
function windowUnit(x,z,w,yaw,sill,frost=false,landing=false) {
  return group('Glazing',x,z,yaw,()=>{
    const head=landing?2.38:2.49, h=head-sill, n=w>2?3:2;
    const depth=landing?.205:.57;
    b(0,-depth,sill,w,.018,h,frost?'frost':'glass');
    for(let j=0;j<=n;j++) b(-w/2+j*w/n,-depth,sill,.073,.105,h,'frame');
    for(const a of [sill,head-.062]) b(0,-depth,a,w,.11,.062,'frame');
    if(!landing && sill<.7) b(0,-depth,sill+.418,w,.11,.06,'frame');
    b(0,.018-depth/2,sill-.035,w+.05,.34+depth,.046,'frame');
    for(const s of signs)b(s*(w/2-.006),-depth/2,sill,.019,depth+.185,h,'wall');
    b(0,-depth/2,head-.01,w,depth+.185,.015,'wall');
    if(!landing) radiator(0,.19,0,w*.69,sill-.2);
    if (!frost && !landing) {
      rod(-w/2-.09,.23,2.61,w/2+.09,.23,2.61,.014,'nut');
      for (const sign of signs) for(let k=0;k<5;k++)
        cyl(sign*(w/2+.005-k*.049),.265+.027*(k%2),.045,.048,2.56,'linen',.035);
    }
  });
}
function slab(x1,x2,z1,z2,m='floor') {
  const x=(x1+x2)/2,z=(z1+z2)/2;
  b(x,z,-.2,x2-x1,z2-z1,.18,'base');
  b(x,z,-.02,x2-x1,z2-z1,.02,m);
}
// A cutaway only hides the upper wall group. The GLB retains every panel.
function wall(x,z,w,d,m='wall',side='inner',detail=()=>{}) {
  b(x,z,0,w,d,split,m);
  group(side,x,z,0,()=>{
    b(0,0,split,w,d,H-split,m); detail();
  });
}
function span(x1,x2,z,m='wall',side='inner') { wall((x1+x2)/2,z,x2-x1,.2,m,side); }
function facade(start,end,z,openings) {
  let left = start;
  for(const [x1,x2,h,frost] of openings) {
    const x = (x1+x2)/2, w = x2-x1;
    span(left,x1,z,'wall','front');
    b(x,z,0,w,.2,Math.min(split,h),'wall');
    group('front',0,0,0,()=>{
      if(h>split) b(x,z,split,w,.2,h-split,'wall');
      b(x,z,2.49,w,.2,H-2.49,'wall');
      windowUnit(x,z,w,pi,h,frost);
    });
    left = x2;
  }
  span(left,end,z,'wall','front');
}
function door(x,z,yaw,w= .9,side='inner',m='oak') {
  group(side,x,z,yaw,()=>{
    for (const s of signs) {
      b(s*(w/2-.031),0,0,.062,.16,2.18,'nut');
      b(w/2-.168,s*.052,.995,.155,.04,.029,'brass').name='Leaf';
    }
    b(0,0,2.12,w,.16,.06,'nut');
    b(0,0,2.18,w,.12,H-2.18,'wall');
    b(0,0,.016,w-.114,.067,2.108,m).name='Leaf';
  });
}
function stair(n) {
  const {b:left,w}=dims[n], end=dims[n+1]?.s ?? 4.20, mid=(w+left)/2;
  const dz = (end-1.25)/9, dy=rise/18;
  group('Landing',0,0,0,()=>{
    b(mid,.625,1.32,w-left,1.25,.16,'wall');
    b(mid,.625,1.48,w-left,1.25,.02,'oak');
  });
  for(const up of [false,true]) {
    // From the hall the first flight ascends on the right, returning on the left.
    const x = up?(mid+left)/2:(mid+w)/2;
    const X = mid+(up?-.064:.064);
    group(up?'Return':'Flight',0,0,0,()=>{
      for(let i=0;i<9;i++) {
        const z=1.25+dz*(i+.5), y=(up?10+i:9-i)*dy;
        b(x,z,y-.055,(w-left)/2-.05,dz+.012,.055,'oak',.009);
        for(const s of signs){
          b(x+s*.414,z,y-.083,.073,dz-.012,.028,'steel');
          b(x+s*.414,z,y-.189,.067,.056,.109,'steel');
        }
        for (let j=0;j<3;j++) rod(X,z+dz*(j-1)/3,y-.03,X,z+dz*(j-1)/3,y+.9+(up?1:-1)*dy*(j-1)/3,.011,'ink');
      }
      rod(X,1.25,1.5+dy/2+.9,X,end,(up?3:0)+dy/2+.9,.032,'nut');
      for(const s of signs) {
        const run=dz*9;
        const beam=b(x+s*.414,1.25+run/2,(up?2.25:.75)-.225,.086,Math.hypot(run,1.5),.154,'steel');
        beam.rotation.x=(up?-1:1)*Math.atan2(1.5,run);
      }
    });
  }
}
const openings=[[],[[.22,1.68,.59],[2.31,3.81,.59],[4.43,6.78,.59,true]],
                    [[.22,1.68,.97],[2.31,3.81,.97],[4.43,6.78,.59]]];
function stairWall(n,w,front) {
  const start=.21,end=1.79;
  wall(w+.1,(front+end)/2,.2,front-end,'wall','right');
  wall(w+.1,start/2,.2,start,'wall','right');
  group('right',0,0,0,()=>{
    const bottom=n===0?0:1;
    if(n<2) {
      b(w+.1,1,bottom,.2,end-start,2.34-bottom,'wall');
      b(w+.1,1,3.88,.2,end-start,.12,'wall');
      windowUnit(w+.1,1,end-start,-q,.84,false,true).position.y=1.5;
    } else b(w+.1,1,1,.2,end-start,H-1,'wall');
  });
}
function entrance(){
  group('front',0,0,0,()=>{
    b(1.99,8.41,2.42,2.96,.2,.38,'wall');
    group('Sectional gate',1.99,8.41,0,()=>{
      for(let j=0;j<5;j++){
        b(0,0,j*.484,2.956,.076,.482,'gate',.009);
        b(0,-.042,j*.484,2.95,.014,.478,'trim');
        b(0,.04,j*.484+.236,2.95,.008,.009,'coffee');
        for(const x of [-1.32,0,1.32]) b(x,-.056,j*.484-.026,.085,.022,.055,'iron');
      }
    });
    for(const x of [.495,3.485]) {
      b(x,8.36,0,.045,.089,2.56,'iron');
      b(x,7.02,2.51,.047,2.78,.063,'iron');
    }
    b(1.99,6.89,2.63,.045,2.82,.052,'iron');
    b(1.99,5.52,2.53,.27,.38,.146,'frame',.034);
    for(const x of [4.36,5.54,6.186,6.84]) b(x,9.055,0,.082,.126,H,'frame');
    for(const y of [0,2.075,2.725]) b(5.6,9.055,y,2.54,.129,.075,'frame');
    b(4.95,9.055,2.15,1.11,.024,.575,'glass');
    b(6.19,9.055,2.15,1.25,.091,.575,'frame');
    b(6.19,9.055,.075,1.25,.025,2,'frost');
    b(6.19,9.055,.702,1.25,.128,.077,'frame');
    group('Street door',4.405,9.05,0,()=>{
      b(.545,0,.076,1.09,.026,2,'glass');
      for(const x of [.043,1.048]) b(x,0,.075,.083,.085,2,'frame');
      for(const y of [.08,.69,1.994]) b(.545,0,y,1.089,.09,.08,'frame');
      for(const s of signs) b(.954,.079*s,1.05,.164,.057,.029,'iron');
    });
  });
}
function shell(n) {
  const {w,d,a,b:p,s} = dims[n];
  slab(-.2,p,-.2,d+.2,n?'floor':'tile');
  if(n===0) slab(p,w+.2,-.2,9.15,'tile');
  else {
    slab(p,w+.2,s,d+.2);
    slab(p,w+.2,-.2,0); slab(w,w+.2,0,.21); slab(w,w+.2,1.79,s);
  }
  span(-.2,w+.2,-.1,'wall','back');
  wall(-.1,d/2,.2,d,'wall','left');
  b(.01,d/2,0,.028,d,.095,'trim');
  b(w/2,.011,0,w,.026,.095,'trim');
  const front = n ? d : 8.95;
  stairWall(n,w,front);
  if(n) {
    facade(-.2,w+.2,d+.1,openings[n]);
  } else {
    span(-.2,.51,d+.1,'wall','front'); span(3.47,p,d+.1,'wall','front');
    span(p,4.36,9.05,'wall','front'); span(6.84,w+.2,9.05,'wall','front');
    entrance();
    wall(4.18,8.73,.2,.44,'wall','left');
  }
  const len = n ? s : 5.76;
  wall((p+a)/2,len/2,p-a,len,'wall',n?'core':'inner');
  if(!n) {
    wall((p+a)/2,7.61,p-a,1.4);
    door((p+a)/2,6.335,q,1.15,'inner','iron');
    span(5.48,w,5.82);
    wall(5.54,6.71,.12,1.58);
    door(5.54,7.95,q,.9);
    wall(5.54,8.675,.12,.55);
    span(4.28,4.43,7.13); span(5.33,5.48,7.13);
    door(4.88,7.13,0,.9);
  }
  stair(n);
  if(n===2) {
    group('Attic',0,0,0,()=>{
      slab(4.28,6.9,4.2,5.39);
      for(let i=0;i<21;i++) cyl(4.3+i*.129,5.36,0,.012,.95,'ink');
      rod(4.29,5.36,.95,6.89,5.36,.95,.03,'nut');
      for(const x of [4.3,6.88]) {
        for(let i=0;i<10;i++) cyl(x,4.2+i*.127,0,.012,.95,'ink');
        rod(x,4.2,.95,x,5.36,.95,.03,'nut');
      }
      for(let i=0;i<11;i++) cyl(5.62+i*.125,s+.025,0,.012,.95,'ink');
      rod(5.60,s+.025,.95,6.89,s+.025,.95,.03,'nut');
    },3);
  }
  group('Ceiling',0,0,0,()=>{
    b(p/2,d/2,H-.016,p,d,.016,'chalk');
    b((p+w)/2,(s+front)/2,H-.016,w-p,front-s,.016,'chalk');
    for(const x of [1,2.94,5.08,6.24]) for(const z of [1.19,3.58,5.93,7.67])
      if(x<p || z>s) cyl(x,z,H-.042,.085,.026,'light');
  });
}

function tap(x,z,y) {
  rod(x,z,y,x,z,y+.245,.017,'brass');
  rod(x,z,y+.245,x,z+.16,y+.245,.016,'brass');
  cyl(x,z+.16,y+.19,.016,.055,'brass');
}
function kitchen() {
  b(1.95,.312,.08,3.9,.62,.802,'moss');
  b(1.95,.29,0,3.85,.5,.1,'ink');
  b(1.95,.334,.88,3.9,.67,.045,'tile');
  b(1.95,.027,.925,3.9,.052,.71,'tile');
  for(let i=0;i<6;i++) {
    const x = i*.65+.325;
    for(let j=0;j<3;j++) {
      b(x,.63,.098+j*.26,.637,.035,.25,'moss',.006);
      b(x,.655,.295+j*.26,.28,.024,.016,'brass');
    }
    b(x,.2,1.61,.64,.39,.955,'oak',.008);
    b(x,.32,1.596,.61,.05,.014,'light');
  }
  b(1.34,.344,.925,.79,.45,.013,'iron',.006);
  b(1.34,.344,.938,.72,.4,.004,'ink');
  tap(1.34,.106,.93);
  b(2.55,.36,.925,.68,.49,.018,'jet',.008);
  for(const dx of signs) for(const dz of signs) {
    cyl(2.55+dx*.17,.36+dz*.113,.944,.095,.003,'iron');
    cyl(2.55+dx*.17,.36+dz*.113,.947,.086,.002,'jet');
  }
  b(2.55,.66,.19,.635,.045,.635,'ink',.017);
  b(2.55,.688,.233,.553,.012,.437,'jet');
  b(2.55,.71,.705,.49,.05,.028,'brass');
  plant(3.57,.37,.926,.45,'clay');
  for(let i=0;i<3;i++) cyl(.33+i*.138,.23,.925,.058,.14+.035*i,'chalk');
  b(.333,1.066,0,.66,.78,2.56,'nut');
  for(const [y,h] of [[.06,.71],[.783,1.24],[2.04,.517]]) {
    b(.665,1.066,y,.048,.76,h,'oak',.009);
    b(.705,1.32,y+.082,.035,.014,.31,'brass');
  }
  group('Dining',1.91,3.01,0,()=>{
    cyl(0,0,0,.255,.727,'nut',.155);
    cyl(0,0,.727,.68,.056,'oak');
    for(let i=0;i<4;i++) {
      const a = i*q+.26;
      chair(.89*Math.sin(a),.89*Math.cos(a),a+pi);
      cyl(.448*Math.sin(a),.448*Math.cos(a),.785,.13,.017,'chalk',.145);
      cyl(.448*Math.sin(a),.448*Math.cos(a),.802,.115,.003,'trim');
    }
    vase(0,0,.784,.82,'earth');
    for(let i=0;i<7;i++) {
      const u = .21*Math.sin(i*2.4), v = .18*Math.cos(i*2.4), y = 1.21+rand()*.18;
      rod(0,0,1.05,u,v,y,.004,'olive'); ball(u,v,y,.098,.098,.082,'chalk');
    }
  });
  art(.028,2.97,1,1.16,1.24,q);
}
function wc(x,z,yaw) {
  group('WC',x,z,yaw,()=>{
    b(0,.1,0,.68,.2,1.13,'trim');
    b(0,.209,.82,.21,.022,.14,'brass');
    b(0,.4,.15,.393,.49,.265,'porcelain',.11);
    ball(0,.499,.416,.415,.56,.095,'porcelain');
    b(0,.1,1.13,.71,.22,.037,'oak');
    plant(.135,.1,1.17,.22);
  });
}
function vanity(x,z,yaw,w) {
  group('Washstand',x,z,yaw,()=>{
    b(0,.23,.2,w,.46,.55,'oak',.02);
    b(0,.461,.459,w,.018,.015,'smoke');
    b(0,.23,.75,w+.03,.49,.042,'tile');
    cyl(0,.28,.792,.154,.123,'porcelain',.202);
    cyl(0,.28,.915,.18,.001,'trim');
    tap(0,.07,.795);
    ball(0,.044,1.515,.71,.08,.81,'brass');
    ball(0,.063,1.515,.67,.081,.77,'mirror');
  });
}
function second() {
  kitchen();
  rug(2.104,6.311,3.132,3.04);
  couch(.612,6.268,q,2.74,3,'linen',true);
  coffee(2.145,6.17,.512);
  media(4.311,6.975,-q,2.247);
  art(.036,5.76,1.14,.81,1.075,q,1);
  art(.036,6.674,1.14,.81,1.075,q);
  lamp(.35,4.51,0,true); plant(.55,7.793,0,1.12,'earth');
  shelves(3.868,2.26,-q,2.64);
  bathroom();
}
function first() {
  radiator(4.376,1.99,q,1.06,.52);
  b(4.347,5.46,1.37,.126,.41,.51,'chalk',.014);
  b(4.51,4.97,.053,.44,1.2,.395,'oak',.015);
  b(4.51,4.97,.448,.44,1.2,.08,'green',.039);
  for(let j=0;j<12;j++) b(4.304,4.473+j*.09,.532,.048,.047,1.6,'oak');
  for(let j=0;j<3;j++) cyl(4.373,4.562+j*.36,1.689,.05,.065,'brass');
  rug(4.89,8.21,.89,1.16,'teal');
  group('Garage',1.95,4.91,0,()=>{
    for(const s of signs) {
      b(s*1.31,0,.002,.052,5.45,.003,'chalk');
      for(const t of signs) {
        const tire=cyl(s*.817,t*1.405,0,.335,.231,'jet');
        tire.rotation.z=q; tire.position.y=.353;
        ball(s*.948,t*1.405,.353,.031,.458,.458,'iron');
        for(let i=0;i<5;i++) b(s*.968,t*1.405,.33,.015,.407,.041,'base').rotation.x=i*pi/5;
      }
    }
    b(0,0,.283,1.784,4.412,.685,'pine',.215);
    b(0,.142,.865,1.616,2.925,.664,'iron',.302);
    b(0,.251,1.457,1.451,1.953,.122,'pine',.059);
    b(0,-1.492,.778,1.695,1.265,.223,'pine',.111);
    for(const s of signs) {
      b(.586*s,-2.179,.667,.395,.075,.132,'light',.037);
      b(.582*s,2.175,.649,.407,.087,.169,'book',.037);
      b(.938*s,-.824,.965,.185,.224,.112,'pine',.052);
      b(.787*s,.165,.944,.046,.09,.526,'pine');
    }
    b(0,2.205,.501,.491,.016,.13,'trim');
    b(0,-2.206,.433,.931,.016,.2,'jet');
  });
  for(let i=0;i<5;i++) {
    b(.5+i*.696,.32,0,.678,.62,.9,'iron');
    for(let j=0;j<4;j++) b(.5+i*.696,.645,.148+.208*j,.42,.036,.022,'base');
  }
  b(1.89,.34,.9,3.55,.685,.066,'oak');
  b(1.89,.05,1.09,3.549,.07,1.018,'iron');
  for(let i=0;i<14;i++) {
    const x=.41+i*.228;
    b(x,.122,1.46,.031,.036,.448,'base');
    b(x,.122,1.278,.065,.059,.248,i%2?'earth':'ochre',.014);
  }
  b(1.89,.174,2.167,3.549,.337,.063,'oak');
  for(const x of [.47,1.175,2.66,3.273]) b(x,.201,2.231,.523,.28,.332,'sand',.012);
  group('Boiler room',0,0,0,()=>{
    b(6.717,8.295,1.05,.414,.574,.798,'frame',.026);
    b(6.503,8.298,1.116,.018,.39,.088,'ink',.006);
    b(6.491,8.29,1.132,.008,.134,.056,'sky');
    cyl(6.717,8.295,1.84,.067,.486,'frame');
    rod(6.717,8.295,2.326,6.717,9.27,2.326,.067,'frame');
    b(6.78,7.56,1.033,.28,.36,.639,'trim',.023);
    b(6.634,7.57,1.206,.024,.091,.13,'ink');
    ball(6.708,6.334,2.08,.393,.393,.481,'redTank');
    cyl(6.708,6.334,1.78,.065,.105,'brass');
    for(let i=0;i<3;i++){
      const y=.268+i*.167,z=8.11+i*.185;
      rod(6.749,6.108,y,6.749,z,y,.034,'iron');
      cyl(6.749,z,y,.027,1.05-y,'brass');
      b(6.749,z,.79,.041,.1,.027,i===0?'redTank':'sky');
    }
    cyl(6.709,6.334,.269,.03,1.51,'iron');
    for(const z of [6.77,7.13,7.55]){
      cyl(6.749,z,.61,.012,.141,'brass');
      ball(6.746,z,.766,.083,.123,.123,'iron');
      ball(6.716,z,.766,.044,.104,.104,'frame');
      rod(6.69,z,.766,6.69,z+.021,.792,.004,'ink');
    }
  });
}
function third() {
  wall(2.246,1.598,.12,3.196,'tile');
  span(0,1.055,3.214); span(1.955,2.44,3.214); span(3.34,3.85,3.214);
  door(1.505,3.214,0); door(2.89,3.214,0);
  span(0,2.98,4.54);
  wall(2.92,4.935,.12,.59);
  span(2.86,3.016,5.33); span(3.916,4.218,5.33);
  door(3.466,5.33,0);
  wall(4.158,6.88,.12,2.9);
  span(4.218,4.423,5.33); span(5.323,6.9,5.33); door(4.873,5.33,0);
  group('Bath',0,0,0,()=>{
    b(1.09,1.553,.002,2.18,3.104,.018,'tile');
    b(1.093,.444,.02,1.916,.837,.52,'porcelain',.175);
    b(1.093,.444,.518,1.689,.636,.063,'trim',.03);
    b(1.093,.444,.568,1.573,.554,.027,'mirror',.013);
    tap(.624,.089,.544);
    vanity(.017,1.73,q,1.022);
    wc(.023,2.644,q);
    b(2.164,1.799,.843,.031,.728,.866,'oak');
    b(2.126,1.799,.902,.061,.56,.607,'green',.026);
  });
  group('Wardrobe',3.847,1.596,-q,()=>{
    b(0,.021,0,2.957,.042,2.497,'nut');
    for(const u of [-1.454,0,1.454]) b(u,.272,0,.042,.543,2.497,'oak');
    for(const h of [.065,.456,2.03,2.456]) b(0,.271,h,2.958,.545,.041,'oak');
    rod(-1.43,.28,1.9,1.43,.28,1.9,.019,'brass');
    for(let i=0;i<20;i++) {
      const u=(i-9.5)*.14;
      rod(u,.28,1.9,u,.28,1.768,.01,'brass');
      b(u,.28,.843,.104,.415,.94,pick(['teal','green','flax','cream','rust']),.05);
    }
    for(const u of [-1.07,-.384,.384,1.07]) b(u,.286,2.072,.568,.443,.307,'flax',.02);
  });
  b(2.68,.054,.239,.647,.072,2,'mirror',.03);
  group('Bedroom',-.16,4.645,0,()=>{
  group('inner',0,0,0,()=>{
    b(1.462,.049,0,2.684,.098,2.8,'moss');
    for (let i=0;i<33;i++) b(.153+i*.0795,.12,0,.047,.049,1.33,'oak');
    b(1.462,.115,1.33,2.684,.07,.03,'light');
    art(1.925,.129,1.494,1.022,1.098,0);
  });
  rug(1.925,1.989,3.188,2.914,'linen');
  b(1.925,1.352,.12,2.014,2.255,.294,'nut',.045);
  b(1.925,.254,.207,2.074,.181,.952,'flax',.085);
  b(1.925,1.38,.403,1.994,2.144,.228,'cream',.101);
  b(1.925,1.789,.559,2.135,1.524,.21,'linen',.094);
  b(1.925,1.135,.716,2.144,.328,.094,'cream',.046);
  b(1.925,2.166,.759,2.158,.566,.074,'green',.033);
  for(const s of signs) {
    if(s===-1) {
    const x=1.925+s*1.402;
    b(x,.422,.135,.595,.55,.429,'nut',.036);
    b(x,.689,.212,.563,.034,.301,'oak',.01);
    lamp(x,.42,.564);
    }
    b(1.925+s*.467,.614,.612,.863,.545,.212,'cream',.103).rotation.x=.25;
    b(1.925+s*.361,.843,.706,.64,.313,.23,s===1?'rust':'green',.113).rotation.x=.33;
  }
  for(const s of signs) b(1.925+s*.58,2.95,.035,.08,.405,.359,'nut');
  b(1.925,2.95,.37,1.577,.508,.165,'rust',.08);
  stack(2.372,2.946,.537,2);
  });
  plant(3.726,7.736,0,.924,'earth');
  group('Nursery',0,0,0,()=>{
    b(6.336,6.526,.082,1.017,2.088,.331,'oak',.04);
    b(6.336,5.547,.097,1.018,.147,.856,'sage',.06);
    b(6.336,6.556,.415,1.008,1.962,.191,'cream',.081);
    b(6.336,6.913,.545,1.04,1.365,.18,'green',.08);
    b(6.336,5.932,.593,.755,.439,.217,'linen',.101);
    b(6.336,7.259,.708,1.031,.364,.063,'gold',.03);
    art(6.348,5.468,1.154,.786,1.002,0,1);
    cyl(5.202,6.609,.006,.624,.024,'flax');
    cyl(5.202,6.609,.03,.54,.005,'linen');
    for(const s of signs) b(5.05+s*.563,7.758,0,.063,.502,.72,'nut');
    b(5.05,7.758,.72,1.388,.575,.053,'oak',.02);
    stack(4.613,7.758,.775,3); lamp(5.524,7.781,.775);
    chair(5.061,7.115,0,'gold');
    shelves(4.227,6.484,q,1.472);
    for(let i=0;i<5;i++) b(4.825+.113*i,6.154+rand()*.165,.036,.111,.111,.111,pick(books),.012).rotation.y=rand();
  });
}
function bathroom() {
  wall(4.384,6.956,.12,2.748,'tile');
  span(4.324,4.515,5.64,'tile'); span(5.415,6.9,5.64,'tile');
  door(4.965,5.64,0,.9);
  b(5.674,7.011,.001,2.455,2.623,.02,'tile');
  b(6.371,6.309,.02,1.043,1.211,.062,'chalk');
  b(6.371,6.309,.082,.966,1.136,.01,'tile');
  b(5.845,6.607,.081,.022,.606,2.057,'glass');
  b(6.368,6.91,.081,1.051,.025,2.057,'glass');
  for (const [x,z] of [[5.845,6.304],[5.845,6.905],[6.885,6.905]]) cyl(x,z,.081,.014,2.062,'ink');
  rod(5.845,6.91,2.14,6.9,6.91,2.14,.016,'ink');
  cyl(6.415,5.789,1.087,.019,1.119,'brass');
  rod(6.415,5.789,2.202,6.415,6.172,2.202,.018,'brass');
  cyl(6.415,6.172,2.146,.149,.055,'brass');
  vanity(4.454,6.821,q,1.17);
  wc(6.89,7.566,-q);
}
export const floors = [first,second,third].map((f,i)=>group(`Level ${i+1}`,0,0,0,()=>{
  group('Architecture',0,0,0,()=>shell(i));
  group('Interior',0,0,0,f);
},rise*i));
export const {exterior,site}=buildExterior({group,b,ball,cyl,rod,part,texture,grain,mat,mats,rand,pick,openings,slab});
