import * as T from 'three';

// Local coordinates match the survey: front faces +Z; the entrance is on the right.
export function buildExterior({group,b,ball,cyl,rod,part,texture,grain,mat,mats,rand,pick,openings,slab}){
  const pi=Math.PI;
  const palette=['#e4bc83','#e7bd87','#cf9668','#c1794e','#9f553c','#9e5035','#673d32','#f0d29b','#765044'];
  function masonry(colors,rows=24,columns=8){
    return texture(768,(c,n)=>{
      c.fillStyle=rows===24?'#917860':'#716e61';c.fillRect(0,0,n,n);
      const dx=n/columns,dy=n/rows;
      for(let j=0;j<rows;j++){
        for(let i=0;i<columns;i++){
          const x=dx*(i+.5*(j%2)),y=j*dy;
          const color=pick(colors);
          for(const u of [x,x-n]){
            c.fillStyle=color;
            c.fillRect(u+1.5,y+1.5,dx-3,dy-3);
            c.fillStyle='#ffffff25';c.fillRect(u+1.5,y+1.5,dx-3,1);
            c.fillStyle='#1d101125';c.fillRect(u+1.5,y+dy-3,dx-3,1.5);
          }
        }
      }
      grain(c,n,27);
    });
  }
  mat('brick','#ffffff',masonry(palette));
  mat('brownBrick','#9d817d',masonry(['#71574c','#71544a','#64483e','#806456']));
  mat('honeyBrick','#ffffff',masonry(['#ca915c','#c68952','#d49861','#dcab76']));
  mat('pavers','#ffffff',masonry(['#c8b69d','#c4b497','#b6937c','#b3a281','#b49582','#ad756a','#bfb295'],10,18));
  for(const [name,color] of [['grass','#809555'],['road','#7d7b75'],['asphalt','#948574']]){
    mat(name,'#ffffff',texture(512,(c,n)=>{
      c.fillStyle=color;c.fillRect(0,0,n,n);
      if(name==='grass') for(let i=0;i<22000;i++){
        c.fillStyle=pick(['#aeb977','#40572a','#91a554','#c3ad71']);
        c.fillRect(rand()*n,rand()*n,1+rand()*2,rand()*6);
      }
      grain(c,n,name==='grass'?80:42);
    }));
  }
  mat('roof','#372e32',null,{metalness:.23,roughness:.49});
  mat('fascia','#59342b');mat('sill','#c3c9ca');mat('hedge','#435531');
  mat('reflect','#607588',null,{roughness:.25});
  mat('darkWindow','#334651',null,{roughness:.25});
  const moduleWidth=7.72, front=9.205;
  // Box UVs in metres. Courses line up across reveals and adjacent floor slabs.
  function skin(x,z,y,w,d,h,m,repeat=2.04){
    if(w<=0 || d<=0 || h<=0)return;
    part(`skin:${[x,z,y,w,d,h,repeat]}`,()=>{
      const g=new T.BoxGeometry(w,h,d),{position:a,uv,normal}=g.attributes;
      for(let i=0;i<a.count;i++){
        const u=normal.getX(i)?a.getZ(i)+z:a.getX(i)+x;
        const v=normal.getY(i)?a.getZ(i)+z:a.getY(i)+y+h/2;
        uv.setXY(i,u/repeat,v/repeat);
      }
      return g;
    },x,z,y+h/2,m);
  }
  function face(x1,x2,y1,y2,m='brick',depth=.638){
    skin((x1+x2)/2,front-depth/2,y1,x2-x1,depth,y2-y1,m);
  }
  function side(z1,z2,y1,y2,m='honeyBrick',x=7.315,thickness=.341){
    skin(x,(z1+z2)/2,y1,thickness,z2-z1,y2-y1,m);
  }
  function triangle(key,points,material){
    part(key,()=>{
      const geo=new T.BufferGeometry();
      const vertices=[...points,...points.slice().reverse()];
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(vertices.flatMap(([x,y,z])=>[z/2.04,y/2.04]),2));
      geo.computeVertexNormals();
      return geo;
    },0,0,0,material);
  }
  function roof(){
    const ridge=4.46, peak=11.93, edge=9.69, run=5.03;
    for(const s of [-1,1]){
      const slope=-s*Math.atan2(edge-peak,run);
      const panel=b(3.61,ridge+s*run/2,(peak+edge)/2-.075,7.92,Math.hypot(peak-edge,run),.15,'roof');
      panel.rotation.x=slope;
      for(let i=0;i<24;i++){
        const x=-.31+i*.338;
        rod(x,ridge,peak+.074,x,ridge+s*run,edge+.074,.017,'fascia');
      }
      b(3.61,ridge+s*run,edge-.15,7.93,.129,.19,'coffee');
      rod(-.35,ridge+s*run,edge-.028,7.58,ridge+s*run,edge-.028,.078,'roof');
    }
    rod(-.35,ridge,peak+.066,7.58,ridge,peak+.066,.097,'roof');
    for(const x of [-.21,7.48]){
      triangle('gable'+x,[[x,9.695,9.26],[x,11.91,4.46],[x,9.695,-.34]],'honeyBrick');
      for(const z of [9.46,-.54]) rod(x,4.46,11.97,x,z,9.71,.086,'coffee');
    }
    // Projecting dormer with the small white mullions visible on the photographs.
    const cx=2.242;
    b(cx,9.174,9.17,1.83,.62,.58,'roof');
    triangle('dormer',[[cx-1.14,9.3,9.65],[cx+1.14,9.3,9.65],[cx,10.42,9.65]],'coffee');
    triangle('attic light',[[cx-.85,9.37,9.668],[cx+.85,9.37,9.668],[cx,10.16,9.668]],'darkWindow');
    b(cx,9.675,9.33,1.76,.08,.071,'frame');
    b(cx,9.675,9.81,.68,.08,.048,'frame');
    for(const s of [-1,1]){
      b(cx+s*.313,9.675,9.35,.05,.081,.49,'frame');
      rod(cx,9.675,10.16,cx+s*.875,9.675,9.37,.034,'frame');
      b(cx+s*.609,8.93,9.878,1.67,1.91,.134,'fascia').rotation.z=-s*.726;
      rod(cx,9.885,10.49,cx+s*1.27,9.885,9.359,.073,'roof');
    }
    b(5.06,4.89,11.52,.84,.607,.823,'brownBrick');
    b(5.06,4.89,12.34,1.01,.785,.096,'roof');
    for(let j=0;j<5;j++) cyl(3.48+j*.899,9.139,9.88,.02,.363,'steel');
    rod(3.44,9.139,10.243,7.164,9.139,10.243,.025,'steel');
  }
  function frontSkin(){
    face(-.235,.51,-.06,2.42);
    face(3.47,4.32,-.06,2.42);
    face(-.235,4.32,2.42,3);
    face(4.32,6.885,2.8,3);
    face(6.885,7.486,-.06,3,'brownBrick',.251);
    for(const n of [1,2]){
      let x=-.235;
      const y=n*3;
      for(const [l,r,sill] of openings[n]){
        face(x,l,y,y+3);face(l,r,y,y+sill);face(l,r,y+2.49,y+3);
        b((l+r)/2,8.863,y+sill-.04,r-l+.084,.804,.047,'sill');
        b((l+r)/2,9.21,y+2.49,r-l+.093,.034,.036,'iron');
        x=r;
      }
      face(x,6.885,y,y+3);face(6.885,7.485,y,y+3,'brownBrick');
    }
    face(-.235,6.885,9,9.79);
    face(6.885,7.485,9,9.79,'brownBrick');
    for(const [x,w] of [[.11,.77],[3.89,.837],[7.183,.606]]) b(x,9.239,-.093,w,.071,.61,'coffee');
    for(const x of [.47,3.514]) b(x,9.231,0,.092,.121,2.48,'coffee');
    b(1.993,9.23,2.42,3.13,.12,.125,'coffee');
    for(const x of [4.314,6.883]) b(x,9.164,0,.087,.17,2.811,'frame');
    b(5.6,9.16,2.76,2.66,.18,.07,'frame');
    b(3.62,9.265,2.932,7.746,.139,.126,'steel');
    for(const x of [-.13,7.297])cyl(x,9.323,2.94,.056,6.763,'coffee');
    rod(7.297,9.309,3.3,3.787,9.324,2.707,.056,'coffee');
    cyl(3.787,9.324,.155,.056,2.552,'coffee');
    rod(3.787,9.324,.155,3.787,9.54,.057,.056,'coffee');
    b(3.965,9.277,1.318,.232,.135,.354,'sill',.013);
    b(3.965,9.347,1.524,.111,.013,.078,'iron');
    ball(4.118,9.302,2.394,.185,.173,.162,'light');
    for(const x of [6.57,6.724]) cyl(x,9.312,.087,.016,2.391,'sand');
    rod(6.71,9.194,2.332,6.71,9.429,2.332,.073,'sill');
    rod(6.71,9.426,2.332,6.71,9.442,2.332,.053,'iron');
  }
  const exterior=group('Exterior',0,0,0,()=>{
    frontSkin();
    side(-.32,.21,-.05,9.78,'brownBrick');
    side(1.79,8.58,-.05,9.78);
    side(8.58,9.2,-.05,9.78,'brownBrick');
    for(const [y,end] of [[-.05,2.34],[3.88,5.34],[6.88,9.78]]) side(.21,1.79,y,end);
    for(const y of [2.34,5.34]) b(7.308,1,y-.033,.432,1.704,.038,'sill');
    for(const z of [2.5,3.86,5.78,6.95]) side(z,z+.166,.47,9.82,'brownBrick',7.497,.029);
    for(const [a,c,low,high] of [[-.32,9.2,0,.52],[-.32,9.2,2.304,2.468],
      [2.5,4.026,2.43,3.31],[2.5,4.026,4.08,5.48],[5.78,7.116,2.43,5.48],
      [4.37,5.45,3.1,4.28],[4.37,5.45,5.76,5.88],[4.37,5.45,7.29,7.41],
      [4.37,4.49,5.76,7.41],[5.33,5.45,5.76,7.41]]){
      side(a,c,low,high,'brownBrick',7.522,.026);
    }
    skin(3.624,-.301,-.08,7.72,.19,9.86,'honeyBrick');
    skin(-.247,4.386,-.08,.089,9.46,9.86,'brownBrick');
    b(7.013,4.1,8.8,.253,8.64,.92,'wall');
    b(3.44,-.104,8.8,7.08,.205,.92,'wall');
    group('Loft deck',0,0,0,()=>{
      slab(-.2,4.28,0,8.52);
      slab(4.28,7.14,5.39,8.52);
    },9);
    b(3.446,8.514,8.8,7.04,.102,.91,'wall');
    b(1.99,8.887,-.17,2.96,.77,.167,'asphalt');
    roof();
  });
  function branches(tier){
    const pos=[],idx=[];
    for(let j=0;j<59;j++){
      const a=j*2.399+2*tier,h=.56+j*.061+rand()*.23;
      const length=(.78+rand()*.48)*Math.pow((4.53-h)/4,.66);
      for(let t=0;t<10;t++){
        const along=t/10,angle=a+(t%2?1:-1)*rand()*.37;
        const x=Math.sin(angle)*along*length,z=Math.cos(angle)*along*length;
        const y=h+.28*along+rand()*.14;
        const radius=.07+length*(1-along)*.23;
        const start=pos.length/3;
        for(let i=0;i<7;i++){
          const theta=i*2*pi/7,r=radius*(.68+rand()*.59);
          pos.push(x+Math.sin(theta)*r,y+rand()*.134,z+Math.cos(theta)*r);
          idx.push(start+i,start+(i+1)%7,start+7,start+(i+1)%7,start+i,start+8);
        }
        pos.push(x+Math.sin(angle)*.112,y+.233+rand()*.196,z+Math.cos(angle)*.112,x,y-.07,z);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    return g;
  }
  function tree(x,z,k){
    group('Pine',x,z,rand()*pi*2,()=>{
      cyl(0,0,0,.102,3.77,'nut',.038);
      ['pine','leaf','hedge'].forEach((m,i)=>part('needles'+i,()=>branches(i),0,0,0,m));
    }).scale.setScalar(k);
  }
  const site=group('Site',0,0,0,()=>{
    skin(1,4,-.31,58,53,.207,'grass',3.38);
    skin(1.755,12.827,-.12,4.06,7.19,.085,'asphalt',2.7);
    skin(5.586,12.803,-.122,2.718,7.303,.095,'pavers',2.31);
    for(const x of [4.18,6.99]) b(x,12.822,-.121,.085,7.306,.107,'trim');
    skin(1,19.82,-.191,58,6.672,.132,'road',4.1);
    skin(1,23.913,-.11,58,1.49,.088,'pavers',2.23);
    skin(14.55,3.57,-.176,5.9,25.769,.11,'road',3.56);
    for(const x of [8.128,9.476,10.504])tree(x,14.971+rand()*.44,.53+rand()*.318);
    for(const z of [1.88,3.96,6.8,10.25])tree(10.83,z,.89+rand()*.35);
    for(let j=0;j<30;j++){
      const x=7.82+rand()*2.84, z=7.72+rand()*1.372;
      ball(x,z,.36,.9,.85,.84+rand()*.87,pick(['hedge','leaf','olive']));
    }
    for(let i=0;i<26;i++){
      ball(-13+i*1.13,25.39,.24,1.47,.937,.81+rand()*.45,pick(['leaf','hedge']));
    }
    // Adjacent sections are context only, not additional walkable apartments.
    for(let i=1;i<=3;i++) group('Neighbour',-moduleWidth*i,0,0,()=>{
      skin(3.625,4.36,-.05,7.72,9.43,9.81,'brick');
      frontSkin();
      roof();
      b(1.99,9.103,0,2.95,.045,2.42,'gate');
      b(5.598,9.112,0,2.473,.051,2.76,'darkWindow');
      for(const x of [4.39,5.56,6.16,6.79]) b(x,9.159,0,.071,.04,2.75,'frame');
      for(const n of [1,2]) for(const [l,r,h] of openings[n]){
        b((l+r)/2,9.114,n*3+h,r-l,.051,2.49-h,'reflect');
        for(const x of [l,(l+r)/2,r]) b(x,9.159,n*3+h,.06,.061,2.49-h,'frame');
        if(h<.7)b((l+r)/2,9.163,n*3+h+.4,r-l,.069,.06,'frame');
      }
      skin(1.74,12.824,-.12,4.06,7.19,.085,'asphalt',2.7);
      skin(5.586,12.803,-.122,2.718,7.303,.095,'pavers',2.31);
    });
    skin(-.33,10.883,-.086,.23,3.35,2.856,'brownBrick');
    b(-.33,10.883,2.77,.3,3.44,.07,'roof');
  });
  return {exterior,site};
}
