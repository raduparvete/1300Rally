import {whole} from '../steps.js'
import {homesteadsByLake} from './enisala.js'
import {passStation} from './passStation.js'
import {waterLayer} from './wetMirror.js'
import {makePaddocks} from './paddocks.js'
import {strawBales} from './harvest.js'
import {tagged,bindParts} from './propMotion.js'
import {industrialRanges} from './industrialRanges.js'
import * as T from 'three';
import {reflectionLayer} from './probe.js';
import {countryHouse,gateBoard,thatch,terracotta,weatheredTile,panes} from './farmhouse.js';
import {receiveLamps} from './lamps.js';
import {shadeCanopy} from './canopy.js';
import {gates} from './gates.js';
import {makeYards} from './yards.js';
import {Details, Instances, geometry, point, color, TAU, random} from './core.js';

const colors=[0xd5cfaf,0xcbccbf,0xd4c0a3,0xb9c7c4,0xe8dfce,0xbdc7a6];
const roofs=[0x8e452f,0x753b30,0x86513a,0x5f5a53,0x7d4631];

// Batch the village by finish. Project each face in metres, with its vertical
// axis running upslope so courses of tiles line up on the hipped roofs.
class Village extends Details {
  constructor(w){
    super(w);
    this.finishes=new Map();
    const finish=(type,scale,palette,map,normalMap=null)=>{
      const mat=type==='pane'?new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.146,metalness:.37,envMapIntensity:.81}):
        new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map,normalMap,normalScale:new T.Vector2(.77,.77)});
      mat.name=type;
      mat.onBeforeCompile=shader=>{
        receiveLamps(shader,w,.71);
        shadeCanopy(shader,w,.26);
        if(!w.forest)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight+=diffuseColor.rgb*vec3(.078,.088,.103);
          #include <opaque_fragment>
        `);
      };
      for(const [hex,tint] of palette)this.finishes.set(hex,{type,scale,mat,tint});
    };
    if(!w.forest&&!w.pass){
      finish('plaster',3.1,colors.map(c=>[c,color(c,1.96)]),w.texture('/ground/white_plaster_02_diff.ktx2'));
      finish('thatch',2.45,[[thatch,color(0xffedc1,1.77)]],
        w.texture('/ground/thatch_roof_angled_diff.ktx2'),w.texture('/ground/thatch_roof_angled_nor_gl.ktx2',true));
      finish('gate',1.98,[[gateBoard,color(0xebd2b2,1.38)]],
        w.texture('/ground/wooden_gate_diff.ktx2'),w.texture('/ground/wooden_gate_nor_gl.ktx2',true));
      finish('ceramic',3.09,[[terracotta,color(0xf6e6db,1.1)]],
        w.texture('/ground/clay_roof_tiles_03_diff.ktx2'),w.texture('/ground/clay_roof_tiles_03_nor_gl.ktx2',true));
      finish('tile-old',2.47,[[weatheredTile,color(0xffdbc3,1.56)]],w.texture('/ground/roof_tiles_14_diff.ktx2'));
    }
    if(!w.forest)finish('pane',2,[[panes,color(panes,.59)]],null);
    finish('stone',3.05,[0x696256,0x756f61,0xa18573].map(c=>[c,color(0xe4ddcc)]),w.texture('/ground/old_stone_wall_diff.ktx2'));
    if(!w.pass)finish('tile',2.45,roofs.map((c,i)=>[c,color([0xfff1de,0xd4bfb8,0xf1d3b4,0xe7d2c8,0xf4decc][i])]),
      w.texture('/ground/clay_roof_tiles_diff.ktx2'),w.texture('/ground/clay_roof_tiles_nor_gl.ktx2',true));
    finish('shingle',2.5,[[0x595049,color(0xf7debe)],[0x383330,color(0xc9bbad)],[0x5f5a53,color(0xfaeee0)]],w.texture('/ground/roof_slates_02_diff.ktx2'));
    if(w.pass)finish('sheet metal',3.74,[[0x88342a,color(0xc85141,2.4)],[0x625f58,color(0xc2cbcd,1.19)]],
      w.texture('/ground/rusty_metal_04_diff.ktx2'))
    const wood=[0x644231,0x513425,0x65452e,0x816046,0x5b3e2d,0x5e4433,0x432d24,0x5a3929,0x63513d,0x456655,0x643329,0x746d62,0x645e54,0x5d5648];
    finish('wood',1.85,wood.map(c=>[c,color(c,5.9).lerp(color(0xe7d8c6),.42)]),
      w.texture('/ground/weathered_brown_planks_diff.ktx2'),w.texture('/ground/weathered_brown_planks_nor_gl.ktx2',true));
  }
  face(a,b,c,d,hex){
    const f=this.finishes.get(hex);
    if(!f)return this.w.details.face(a,b,c,d,hex,this.active);
    const key=f.type+':'+Math.floor(a.x/360)+':'+Math.floor(a.z/360);
    if(!this.buckets.has(key))this.buckets.set(key,{pos:[],col:[],idx:[],uv:[],mat:f.mat});
    const bucket=this.buckets.get(key), {pos,col,idx,uv}=bucket, start=pos.length;
    const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const u=new T.Vector3(n.z,0,-n.x).normalize();
    if(!u.lengthSq())u.set(1,0,0);
    const v=n.cross(u);
    if(v.y<0)v.negate();
    const offset=Math.sin(a.z*.58+a.x*.7);
    const add=(p,ao)=>{
      const q=p.clone().sub(a),shade=ao*(.93+.07*offset);
      pos.push(p.x,p.y,p.z);
      uv.push(q.dot(u)/f.scale+offset,q.dot(v)/f.scale);
      col.push(f.tint.r*shade,f.tint.g*shade,f.tint.b*shade);
    };
    let i=pos.length/3;
    if(d&&b.y-a.y>2.5&&(f.type==='plaster'||f.type==='wood')){
      // Occlusion fades away from the foundation and beneath the overhang.
      for(const [t,ao] of [[0,.5],[.13,1],[.8,1],[.94,.72],[1,.36]]){
        add(a.clone().lerp(b,t),ao);
        add(d.clone().lerp(c,t),ao);
        if(t<1)idx.push(i,i+2,i+3,i,i+3,i+1);
        i+=2;
      }
    }else{
      const base=f.type==='wood'||f.type==='stone'?.61:.91;
      add(a,base);add(b,b.y>a.y?1:base);add(c,1);
      idx.push(i,i+1,i+2);
      if(d){add(d,d.y>a.y?1:base);idx.push(i,i+2,i+3);}
    }
    if(this.active)tagged(bucket,this.active,start,pos.length);
  }
  finish(){
    for(const b of this.buckets.values()){
      const mesh=new T.Mesh(geometry(b.pos,b.idx,b.col,b.uv),b.mat);
      bindParts(mesh,b);
      mesh.layers.enable(reflectionLayer);
      if(this.w.pass)mesh.layers.enable(waterLayer)
      mesh.name='Building • '+b.mat.name;
      mesh.castShadow=mesh.receiveShadow=true;
      industrialRanges(mesh,b.parts);
      this.w.put(mesh,this.w.forest?this.w.range:955);
    }
    this.buckets.clear();
  }
}

// Local x goes along the facade, z points out through the front door.
function frame(w,p,heading){
  const m=w.details,c=Math.cos(heading),s=Math.sin(heading);
  const at=(x,y,z)=>new T.Vector3(p.x+c*x-s*z,p.y+y,p.z+s*x+c*z);
  const box=(x,y,z,width,height,depth,hex)=>m.box(at(x,y,z),width,height,depth,heading,hex);
  function roof(y,width,depth,rise,col,hip=0){
    const a=width*.5,b=depth*.5;
    const left=at(0,y+rise,-b+hip),right=at(0,y+rise,b-hip);
    for(const k of [-1,1]){
      const f=at(k*a,y,b),g=at(k*a,y,-b);
      m.face(f,g,left,right,col);
      m.beam(f,g,.16,.17,0x382419);
      m.beam(f,right,.15,.13,0x4a2d21);
      m.beam(g,left,.15,.13,0x4a2d21);
      m.face(at(-a,y,k*b),at(a,y,k*b),k>0?right:left,null,hip===0?0x5a3929:col);
    }
    m.beam(left,right,.15,.16,col);
  }
  return {at,box,roof};
}

function house(w,p,barn){
  const r=w.rand;
  const {box,roof,at}=frame(w,p,p.heading);
  const wall=barn?0x644231:w.forest?0x816046:colors[Math.floor(r()*colors.length)];
  const tiles=barn?0x595049:w.forest?0x383330:roofs[Math.floor(r()*roofs.length)];
  const a=3.1+r()*1.4,b=3.24+r()*2.2;
  const h=(barn?3.7:3.26)+r()*.8;
  w.course?.box(at(0,-2.48,0),2*a+.13,2*b+.13,h+2.48,p.heading,'timber');
  box(0,-.96,0,2*a+.13,3.04,2*b+.13,0x696256);
  box(0,h/2+.24,0,2*a,h-.48,2*b,wall);
  roof(h,2*a+1.22,2*b+1.34,a*(.76+r()*.32),tiles,barn?.28:r()>.4?.08:2.41);
  if(barn){
    for(let i=0;i<2;i++){
      const x=i?1:-1;
      box(x*.97,1.79,b+.055,1.89,2.88,.124,0x513425);
      w.details.beam(at(x*.12,.58,b+.14),at(x*1.76,3.1,b+.14),.106,.094,0x805a3b);
    }
    for(const k of [-1,1]){
      box(k*2.02,1.8,b+.085,.19,3.38,.22,0x432d24);
      for(const y of [.78,2.95])box(k*1.61,y,b+.19,.68,.069,.032,0x282620);
      for(const z of [-b,-b*.45,0,b*.45,b])box(k*a,h*.5,z,.21,h,.18,0x513425);
    }
    box(0,3.42,b+.08,4.52,.25,.23,0x432d24);
    return;
  }
  box(-a*.57,h+1.43,-b*.48,.6,3.85,.56,0xa18573);
  box(-a*.57,h+3.36,-b*.48,.74,.18,.68,0x643922);
  box(0,1.51,b+.06,1.17,2.15,.16,0x432d24);
  box(0,1.98,b+.16,.77,.66,.05,0x3f5154);
  const trim=r()>.45?0x456655:0x643329;
  const porch=w.forest||a>3.64;
  const wide=porch?a+.41:1.04;
  const out=porch?1.79:1.05;
  // Lean-to canopy, wood fascia and iron gutter.
  const m=w.details;
  m.face(at(-wide,2.8,b+out),at(wide,2.8,b+out),at(wide,3.24,b-.02),at(-wide,3.24,b-.02),tiles);
  box(0,2.76,b+out,wide*2+.04,.155,.135,0x513425);
  box(0,2.78,b+out+.082,wide*2+.1,.079,.065,0x373c39);
  if(porch)box(0,.01,b+.78,2*a+.11,.72,1.57,0x696256);
  box(0,h-.19,0,2*a+.12,.11,2*b+.1,0xded7c7);
  box(0,.61,0,2*a+.15,.125,2*b+.16,0x9b917d);
  for(const k of [-1,1]){
    const edge=k*(wide-.36);
    m.beam(at(edge,3.17,b),at(edge,2.71,b+out),.102,.1,0x513425);
    if(porch){
      for(const post of [edge,k*.94]){
        box(post,1.55,b+out-.32,.145,2.46,.145,0x65452e);
        box(post,2.57,b+out-.32,.23,.165,.22,0x65452e);
      }
      box((edge+k*.94)/2,1.17,b+out-.32,Math.abs(edge)-.94,.118,.145,0x513425);
      for(let j=1;j<11;j++)box(k*(.94+(Math.abs(edge)-.94)*j/11),.75,b+out-.32,.107,.82,.057,0x65452e);
    }else m.beam(at(edge,2.29,b),at(edge,2.83,b+out*.8),.095,.095,0x513425);
    const x=k*a*.63;
    box(x,1.99,b+.05,1.43,1.56,.12,0xe1dcc8);
    box(x,1.99,b+.13,1.26,1.39,.06,0x31464b);
    box(x,1.99,b+.18,.088,1.42,.041,0xe9e1d2);
    box(x,2.22,b+.18,1.28,.074,.04,0xe9e1d2);
    box(x,1.18,b+.13,1.68,.125,.31,0xcac1ab);
    box(x,2.83,b+.1,1.6,.09,.21,0xe1dcc8);
    for(const n of [-1,1]){
      box(x+.98*n,2,b+.072,.49,1.55,.09,trim);
      for(const y of [1.43,2.51])box(x+.98*n,y,b+.136,.48,.074,.04,0x3b3429);
    }
    box(k*(a+.11),h/2,b-.18,.096,h,.096,0x545450);
    box(k*(a+.62),h,b*.015,.118,.125,2*b+1.36,0x444441);
    for(let j=-1;j<2;j++){
      box(k*(a+.06),2,j*b*.62,.13,1.49,1.27,0xded7c7);
      box(k*(a+.14),2,j*b*.62,.068,1.28,1.13,0x2d3f41);
      box(k*(a+.18),2,j*b*.62,.045,1.31,.087,0xd8d0b6);
      box(k*(a+.18),2.22,j*b*.62,.045,.066,1.14,0xd8d0b6);
      box(k*(a+.14),1.22,j*b*.62,.3,.11,1.46,0xaaa18d);
    }
  }
  box(0,.35,b+.47,1.8,.24,.92,0x948778);
  box(0,.18,b+(porch?1.72:.8),2,.19,.99,0x8f8277);
}

function church(w,p){
  const {box,roof,at}=frame(w,p,p.heading),m=w.details;
  const timber=0x5b3e2d,tile=0x383330;
  box(0,-.78,0,8.52,3.54,16.3,0x756f61);
  box(0,3.45,0,8.24,5.25,16,timber);
  for(let k=0;k<8;k++)box(0,1.1+k*.59,0,8.36,.1,16.09,0x3f2a20);
  roof(5.85,10.8,18,5.42,tile,2.25);
  for(const sign of [-1,1]){
    for(let i=0;i<5;i++){
      const x=sign*4.29,z=-6.38+i*3;
      box(x,3.56,z,.11,2.28,1.16,0xab8764);
      box(x+sign*.09,3.56,z,.12,2.06,1,0x222724);
      box(x+sign*.16,3.56,z,.064,2.08,.08,0xb09469);
      box(x+sign*.16,3.94,z,.064,.08,1.02,0xb09469);
    }
  }
  box(0,6.17,6.2,4.4,11.9,4.4,0x5e4433);
  box(0,12.25,6.2,5.74,.3,5.74,0x36211c);
  box(0,12.02,6.2,5.21,.17,5.21,0x65452e);
  box(0,13.07,6.2,4.95,.11,4.95,0x816046);
  box(0,14.48,6.2,5.51,.22,5.51,0x65452e);
  box(0,2.52,8.48,2.17,3.32,.19,0x432d24);
  box(0,4.39,8.55,2.74,.23,.27,0x816046);
  for(const k of [-1,1]){
    box(k*1.17,2.52,8.55,.19,3.61,.27,0x816046);
    for(let i=-6;i<=6;i++){
      box(k*2.39,12.74,6.2+i*.36,.08,.72,.08,0x65452e);
      box(i*.36,12.74,6.2+k*2.39,.08,.72,.08,0x65452e);
    }
  }
  box(0,13.43,6.2,4.1,2.18,4.13,0x221f18);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    box(2.28*i,13.46,6.2+j*2.28,.19,2.31,.19,0xa5825a);
  }
  const tip=(x,y,z,r,h)=>{
    const top=at(x,y+h,z);
    for(let j=0;j<8;j++){
      const a=j*TAU/8,b=a+TAU/8;
      m.face(at(x+Math.cos(a)*r,y,z+Math.sin(a)*r),at(x+Math.cos(b)*r,y,z+Math.sin(b)*r),top,null,tile);
    }
  };
  tip(0,14.55,6.2,4.66,2.22);
  tip(0,15.2,6.2,2.47,11.8);
  for(const i of [-1,1])for(const j of [-1,1])tip(i*2.17,15.04,6.2+j*2.17,.73,3.38);
  box(0,27.42,6.2,.13,1.83,.13,0xbfa875);
  box(0,27.78,6.2,1.34,.13,.13,0xbfa875);
}

function fence(w,a,b,side){
  const m=w.details,track=w.track;
  const d=side*(track.width/2+2.85);
  let prev;
  for(let s=a;s<=b;s+=2.92){
    const t=track.sample(s);
    const q=point(t,d);
    q.y=w.ground(q.x,q.z);
    const height=1.04+w.rand()*.23;
    m.active=prev?w.course?.panel(prev,q,height):w.course?.post(q,.083,height,'wood',12,330);
    m.box([q.x,q.y+.46,q.z],.146,height+.28,.143,t.heading,0x65452e);
    if(prev){
      if(b-a<20&&Math.sin(a*.351)>-.45){
        for(let i=1;i<13;i++){
          const slat=prev.clone().lerp(q,i/13);
          slat.y+=.46;
          slat.x-=side*Math.cos(t.heading)*.075;
          slat.z-=side*Math.sin(t.heading)*.075;
          m.box(slat,.059,1.11+.046*Math.sin(s+i*23),.156,t.heading,0x65452e);
        }
      }
      for(const lift of [.45,.9]){
        const y=new T.Vector3(0,lift,0);
        m.beam(prev.clone().add(y),q.clone().add(y),.066,.136,0x816046);
      }
    }
    m.active=null;
    prev=q;
  }
}

function wires(w,start,end,side){
  const m=w.details;
  let previous;
  for(let s=start;s<end;s+=38){
    if(w.hamlet){
      for(let j=0;j<5;j++){
        const q=point(w.track.sample(s),side*7.04);
        if(!w.hamlet.clear(q.x,q.z,1.25))break;
        s+=1.75;
      }
    }
    const p=w.track.sample(s),q=point(p,side*7.04);
    q.y=w.ground(q.x,q.z);
    const h=7.1+w.rand()*.4;
    w.course?.post(q,.132,h,'timber');
    m.box([q.x,q.y+h*.5-.3,q.z],.225,h+.74,.212,p.heading,0x63513d);
    m.box([q.x,q.y+h-.48,q.z],2.42,.15,.14,p.heading,0x56493f);
    const line=[];
    for(const d of [-1,0,1]){
      const a=point({...p,...q,bank:0},d,h-(d?.28:0));
      m.box(a,.175,.28,.138,p.heading,0x657d77);
      line.push(a);
      if(!previous)continue;
      const b=previous[d+1];
      const span=[b];
      for(let j=1;j<=12;j++){
        const c=b.clone().lerp(a,j/12);
        c.y-=Math.sin(j/12*Math.PI)*.82;
        span.push(c);
      }
      w.cables.run(span,.021);
    }
    previous=line;
  }
}

// A seamless layer of broken stems. Bundles slant together locally, with
// shorter loose fibres crossing the packed straw.
function strawMap(r){
  const size=256,pixels=new Uint8Array(size*size*4);
  for(let i=0;i<pixels.length;i+=4)pixels.set([108,77,46,255],i);
  for(let n=0;n<10600;n++){
    const x=r()*size,y=r()*size;
    const lean=.57*Math.sin(TAU*(3*x+2*y)/size)+.4*Math.cos(TAU*5*x/size);
    const length=8+r()*41,angle=lean+(r()-.5)*(n>8700?3.7:1.04);
    const dx=Math.sin(angle),dy=Math.cos(angle),curve=r()-.5;
    const value=91+r()*154,red=value,green=value*.81+r()*12-5,blue=value*.56+r()*17-9;
    for(let i=0;i<length;i++){
      const k=i/length;
      const px=Math.floor(x+(dx+curve*k)*i)&255,py=Math.floor(y+dy*i)&255;
      const j=(py*size+px)*4,weight=.42+.47*Math.sin(k*Math.PI);
      pixels[j]+=(red-pixels[j])*weight;
      pixels[j+1]+=(green-pixels[j+1])*weight;
      pixels[j+2]+=(blue-pixels[j+2])*weight;
    }
  }
  const map=new T.DataTexture(pixels,size,size);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

function haystacks(w){
  const r=random(391),map=strawMap(r);
  const profile=[[1.24,-.45],[1.63,.18],[1.72,.45],[1.61,.62],[1.75,.7],[1.69,1.02],
    [1.57,1.28],[1.65,1.32],[1.46,1.68],[1.32,1.97],[1.38,2.01],[1.23,2.26],
    [1,2.63],[.87,2.86],[.92,2.91],[.67,3.17],[.4,3.48],[.2,3.67],[0,3.73]];
  const pos=[],idx=[],col=[],uv=[],sides=32;
  for(let j=0;j<profile.length;j++){
    const [radius,y]=profile[j];
    for(let i=0;i<=sides;i++){
      const a=TAU*(i%sides)/sides;
      const irregularity=.042*Math.sin(5*a+y)+.029*Math.cos(11*a-y*2)+.031*Math.sin(17*a+5*y);
      const d=radius*(1+irregularity);
      const h=y+radius*(.047*Math.sin(3*a+1.6*y)+.024*Math.sin(9*a-y));
      const shade=(.85+irregularity*1.6)*(j<2?.36:j===2?.71:[3,6,9,13].includes(j)?.64:1);
      const index=pos.length/3;
      pos.push(Math.sin(a)*d+.094*Math.sin(y*1.7),h,Math.cos(a)*d*.94);
      col.push(shade,shade,shade*(j<4?.81:1));
      uv.push(i/sides*5,h*.77);
      if(i<sides&&j<profile.length-1){
        const next=index+sides+1;
        idx.push(index,index+1,next,next,index+1,next+1);
      }
    }
  }
  // Tufts hanging over the projecting layers soften the outline at close range.
  for(let k=0;k<450;k++){
    const row=[2,4,5,7,8,10,11,14,15][Math.floor(r()*9)];
    const a=TAU*r(),sn=Math.sin(a),cs=Math.cos(a);
    const [radius,y]=profile[row];
    const i=pos.length/3,d=radius*(1+.042*Math.sin(5*a+y)+.029*Math.cos(11*a-y*2)+.031*Math.sin(17*a+5*y));
    const h=y+radius*(.047*Math.sin(3*a+1.6*y)+.024*Math.sin(9*a-y));
    const width=.013+.061*r(),length=.08+r()*.26,u=r(),v=r();
    const lean=(r()-.5)*.24;
    for(const [x,z,height,light] of [[-width,-.066,.07,.63],[lean,.19,-length,1.1],[width,-.066,.07,.73]]){
      pos.push(sn*(d+z)+cs*x+.094*Math.sin(y*1.7),h+height,cs*(d+z)*.94-sn*x);
      uv.push(u+x,v+height);col.push(light,light,light);
    }
    idx.push(i,i+1,i+2);
  }
  const stack=geometry(pos,idx,col,uv);
  const mat=new T.MeshLambertMaterial({map,bumpMap:map,bumpScale:.004,vertexColors:true,side:T.DoubleSide});
  return new Instances(w,stack,mat,340,155,true);
}

function meadows(w) {
  const {track,rand:r,details:m}=w;
  const hay=haystacks(w);
  for(let s=25;s<track.length;s+=11+r()*30){
    const t=track.sample(s),p=point(t,(r()>.5?-1:1)*(14+r()*66));
    if(w.nearest(p.x,p.z).d<9||w.hamlet?.clear(p.x,p.z,2.4)||w.buildings.some(a=>(p.x-a.x)**2+(p.z-a.z)**2<a.r*a.r))continue;
    const h=w.ground(p.x,p.z),scale=.7+r()*.62;
    const width=scale*(1+.14*Math.sin(p.x));
    const angle=r()*TAU,tint=color(0xfff6df,.84+.34*r());
    if(w.hamlet?.rails.clear(p.x,p.z,2.4*scale))continue;
    hay.add(p.x,h-.17,p.z,0,angle,0,width,scale,width,tint);
    m.box([p.x,h+2.37*scale,p.z],.096,4.79*scale,.096,0,0x644024);
  }
  hay.finish();
}

function* valley(w){
  for(const p of w.hamlet.sites){
    yield;
    w.buildings.push({x:p.x,z:p.z,r:Math.hypot(p.a,p.b)+.91});
    w.course?.box({...p,y:p.y-2.2},2*p.a,2*p.b,6,p.heading,p.barn?'timber':'concrete');
    if(p.kind==='church')church(w,p);
    else countryHouse(w,p);
  }
  yield;
  gates(w);
  yield;
  makeYards(w);
  yield;
  for(const [a,b,side] of [[26,378,1],[522,936,-1],[1053,1284,-1],
    [1553,1796,1],[1796,2067,1],[2209,2542,-1]])wires(w,a,b,side);
  for(const [a,b,d] of [[377,438,-1],[918,980,-1],[1418,1521,1],[2038,2086,-1]])fence(w,a,b,d);
  yield;
  makePaddocks(w);
  yield;
  meadows(w);
}

function* timber(w){
  const details=new Village(w);
  const local={...w,details};
  for(const p of w.plots.sites){
    if(p.kind!=='cabin')continue;
    yield;
    const site={...p,heading:p.heading+Math.sign(p.side)*Math.PI*.5};
    w.buildings.push({x:p.x,z:p.z,r:7});
    house(local,site,p.s===117||p.s===2090);
  }
  details.finish();
}

export const makeBuildings=whole(buildingSteps);
export function* buildingSteps(w){
  w.buildings=[];
  if(w.pass){
    const details=new Village(w)
    passStation(w,details,frame)
    details.finish()
    return
  }
  if(w.steppe){
    wires(w,-122,712,-1);
    wires(w,861,1503,1);
    wires(w,2504,3549,1);
    yield;
    strawBales(w,strawMap(random(472)));
    const details=new Village(w);
    yield;
    homesteadsByLake(w,details);
    yield;
    details.finish();
  }
  else if(w.forest)yield* timber(w);
  else if(w.hamlet){
    const details=new Village(w);
    yield* valley({...w,details});
    yield;
    details.finish();
  }
}
