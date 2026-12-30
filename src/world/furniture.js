import {whole} from '../steps.js'
import {tagged,bindParts} from './propMotion.js'
import {waterLayer} from './wetMirror.js';
import {timingGates} from './timingGate.js'
import * as T from 'three';
import {valleySide} from '../edges.js';
import {barrierSteps} from './barriers.js';
import {noVerge} from '../surface.js';
import {receiveLamps} from './lamps.js';
import { canvas, geometry, point } from './core.js';
import {climbFurniture} from './climb/signs.js'

const red='#ca291c', blue='#164e88', white='#f5f2e3',ink='#141c22';
const altitudeTiles=[14,15,2];

export function arrowPlate(c,left){
  c.fillStyle=white;c.fillRect(0,0,512,256);c.fillStyle=red;
  if(left)c.transform(-1,0,0,1,512,0);
  c.beginPath();c.moveTo(64,0);c.lineTo(260,0);c.lineTo(454,128);
  c.lineTo(260,256);c.lineTo(64,256);c.lineTo(260,128);c.fill();
  c.lineWidth=7;c.strokeStyle='#36372e';c.strokeRect(4,4,504,248);
}
function signTexture(track) {
  function text(c,t,x,y,size,fill=ink) {
    c.font='900 '+size+'px Arial, sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=fill;
    c.fillText(t,x,y,460);
  }
  return canvas(2048,1024,(ctx)=>{
    function plate(k,bg,draw){
      ctx.save();ctx.translate(k%4*512,Math.floor(k/4)*256);
      ctx.fillStyle=bg;ctx.fillRect(0,0,512,256);draw(ctx);ctx.restore();
    }
    for(let i=0;i<2;i++){
      plate(i,white,c=>arrowPlate(c,i));
      plate(4+i,white,c=>{
        c.strokeStyle=ink;c.lineWidth=10;c.strokeRect(9,9,494,238);
        const signs=track.id==='bicaz'?['Lacu Roșu','Bicaz-Chei']:track.id==='dobrogea'?['Tulcea','Agighiol']:track.dam?['Baraj Vidraru','Cumpăna']:['Mărișel','Măguri'];
        text(c,signs[i],256,140,Math.min(100,840/signs[i].length));
      });
      plate(6+i,blue,c=>{
        c.strokeStyle=white;c.lineWidth=8;c.strokeRect(10,10,492,236);
        const village=track.id==='transalpina'?(i?'Rânca':'Transalpina'):i?'Păltiniș':'Bâlea Lac';
        text(c,village,255,137,94,white);
      });
    }
    plate(8,'transparent',c=>{
      c.scale(2,1);c.lineJoin='round';
      c.fillStyle=white;c.strokeStyle=red;c.lineWidth=20;
      c.beginPath();c.moveTo(128,18);c.lineTo(239,227);c.lineTo(17,227);
      c.closePath();c.fill();c.stroke();
      text(c,'!',128,157,137);
    });
    plate(9,'transparent',c=>{
      c.scale(2,1);c.fillStyle=white;c.strokeStyle=red;c.lineWidth=22;
      c.beginPath();c.arc(128,128,114,0,Math.PI*2);c.fill();c.stroke();
      text(c,'40',128,139,125);
    });
    for(const [i,{from,to}] of (track.tunnels||[]).entries())plate(10+i,blue,c=>{
      c.strokeStyle=white;c.lineWidth=7;c.strokeRect(10,10,492,236);
      text(c,'DN7C',256,47,46,white);
      text(c,'Tunel',256,124,84,white);
      text(c,'Lungime '+(to-from)+' m',256,206,47,white);
    });
    if(track.dam)plate(3,blue,c=>{
      c.strokeStyle=white;c.lineWidth=7;c.strokeRect(10,10,492,236);
      text(c,'Barajul Vidraru',256,66,60,white);
      text(c,'Înălțime 166 m',256,141,46,white);
      text(c,'Coronament 305 m',256,198,46,white);
    });
    if(track.id==='bicaz')plate(10,blue,c=>{
      c.strokeStyle=white;c.lineWidth=7;c.strokeRect(10,10,492,236);
      text(c,'Tunel',256,47,51,white);
      text(c,'Lacu Roșu',256,101,46,white);
      text(c,'Cheile Bicazului',256,151,47,white);
      text(c,'Lungime '+(track.gallery[1]-track.gallery[0])+' m',256,209,43,white);
    });
    for(const [i,tile] of altitudeTiles.entries())plate(tile,white,c=>{
      c.fillStyle=red;c.fillRect(0,0,512,78);
      const pass=track.id==='transalpina';
      c.save();c.scale(2.4,1);text(c,pass?'67C':'7C',107,44,68,white);
      text(c,(pass?1600:1800)+i*50,107,147,83);text(c,'m',107,220,53);c.restore();
    });
    if(track.dam){
      // Two direction arrows share a tile. The board below them is covered in
      // travellers' stickers, none of them of a real brand.
      plate(2,'transparent',c=>{
        c.clearRect(0,0,512,256)
        for(const [y,name,far,road] of [[0,'Bâlea Lac','55',true],[128,'Cumpăna','35',false]]){
          const x=road?4:92
          c.beginPath();c.moveTo(x,y+6);c.lineTo(462,y+6);c.lineTo(508,y+64);c.lineTo(462,y+122);c.lineTo(x,y+122);c.closePath()
          c.fillStyle=blue;c.fill()
          c.strokeStyle=white;c.lineWidth=5;c.beginPath();c.moveTo(x+8,y+14);c.lineTo(457,y+14);c.lineTo(497,y+64);c.lineTo(457,y+114);c.lineTo(x+8,y+114);c.closePath();c.stroke()
          c.font='700 58px Arial, sans-serif';c.textBaseline='middle';c.fillStyle=white
          c.textAlign='left';c.fillText(name,road?106:112,y+68,245);c.textAlign='right';c.fillText(far,448,y+68)
          if(road){
            c.fillStyle='#8e2a22';c.strokeStyle=white;c.lineWidth=4
            c.beginPath();c.moveTo(24,y+34);c.lineTo(52,y+28);c.lineTo(80,y+34);c.lineTo(82,y+68);c.lineTo(52,y+98);c.lineTo(22,y+68);c.closePath();c.fill();c.stroke()
            c.font='700 32px Arial, sans-serif';c.textAlign='center';c.fillStyle=white;c.fillText('7C',52,y+62)
          }
        }
      })
      plate(7,'#dcd8cc',c=>{
        let seed=77
        const r=()=>(seed=seed*16807%2147483647)/2147483647
        for(let i=0;i<120;i++){
          const x=8+496*r(),y=6+244*r(),a=16+20*r(),b=a*(.6+.6*r())
          c.save();c.translate(x,y);c.rotate((r()-.5)*.9)
          c.fillStyle=['#1d1f22','#b8302a','#e9e4d2','#23507a','#d6a92c','#3d6f45','#7b7f82','#e6e6e2'][Math.floor(r()*8)]
          c.beginPath();r()<.45?c.arc(0,0,a*.6,0,7):c.rect(-a*.7,-b*.5,a*1.4,b);c.fill()
          c.fillStyle=r()<.5?'#f1ede0':'#22262a';c.fillRect(-a*.4,-b*.12,a*.8,b*.2)
          c.restore()
        }
      })
    }
    for(let i=0;i<2;i++)plate(12+i,white,c=>{
      c.fillStyle=red;c.fillRect(0,0,512,75);
      c.save();c.scale(2,1);text(c,'SECTOR',128,43,50,white);
      text(c,String(i+1),128,173,170);c.restore();
    });
  },false);
}

// A tile is one of 16, or [left, bottom, width, height] in the texture.
export function plates(w,paint=signTexture){
  w.sightLines=[];
  const pos=[],idx=[],uv=[],signs={};
  let pole;
  function put(p,d,lift,width,height,tile,post=true,r=0){
    const c=point(p,d,lift,r);
    const shaped=tile===8||tile===9;
    if(post){
      w.sightLines.push({x:c.x,z:c.z,heading:p.heading,width});
      const rear=point(p,d,lift,r+.096),h=w.ground(rear.x,rear.z);
      // Several warning plates can share one mast.
      if(!pole||Math.hypot(pole.x-rear.x,pole.z-rear.z)>.02){
        pole=w.course?.post({x:rear.x,z:rear.z,y:h},.05,c.y-h+height*.5,'sign',19+width*height*5,732);
      }
      if(pole){
        pole.faceWidth=Math.max(pole.faceWidth||0,width);
        pole.h=Math.max(pole.h,c.y-h+height*.5);
      }
      w.details.active=pole;
      w.details.box([rear.x,(c.y+h)*.5-.12,rear.z],.065,c.y-h+.35,.065,p.heading,0x959892);
      if(!shaped)w.details.box(point(p,d,lift,r+.036),width,height,.058,p.heading,0x737774);
      for(const sign of shaped?[]:[-1,1]){
        w.details.box(point(p,d,lift+height*.36*sign,r+.074),width*.87,.034,.022,p.heading,0x999b98);
        w.details.box(point(p,d,lift+height*.36*sign,r-.004),.015,.015,.013,p.heading,0x999c99);
      }
    }
    const [a,b,across,up]=Array.isArray(tile)?tile.map(v=>v*4):[tile%4,3-Math.floor(tile/4),1,1],k=pos.length/3;
    for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
      const u=(x-.5)*width;
      pos.push(c.x+u*Math.cos(p.heading),c.y+(y-.5)*height,c.z+u*Math.sin(p.heading));
      uv.push((a+(.009+.982*x)*across)*.25,(b+(.016+.968*y)*up)*.25);
    }
    idx.push(k,k+1,k+2,k,k+2,k+3);
    tagged(signs,w.details.active,k*3,pos.length);
    w.details.active=null;
  }
  function finish(){
    const tex=globalThis.document?.createElement?paint(w.track):null;
    const mat=new T.MeshLambertMaterial({map:tex,side:T.DoubleSide,alphaTest:.49});
    mat.onBeforeCompile=shader=>receiveLamps(shader,w,1.9);
    const mesh=new T.Mesh(geometry(pos,idx,null,uv),mat);
    bindParts(mesh,signs);
    mesh.userData.obstacle=true;
    mesh.castShadow=false;mesh.receiveShadow=true;
    mesh.layers.enable(waterLayer);
    w.group.add(mesh);
  }
  return {put,finish};
}

// The direction sign at the end of the dam stands against the parapet, so it
// is out of reach of a car that slides along it.
function directions(w,sign){
  const base=w.track.sample(2952),at=point(base,-4.27,.15),m=w.details;
  const eye=w.track.sample(2925),heading=Math.atan2(at.x-eye.x,eye.z-at.z)-.5;
  const p={...at,x:at.x,y:at.y,z:at.z,heading,bank:0,slope:0,curvature:0};
  sign.put(p,0,2.86,2.3,1.15,2,false);
  sign.put(p,.12,2.05,1.9,.42,[.75,.5,.25,.125],false);
  for(const d of [-.42,.62])m.box(point(p,d,1.68,.05),.07,3.4,.05,heading,0x9a9d9a);
}

export const makeFurniture=whole(furnitureSteps);
export function* furnitureSteps(w) {
  const {track,forest,alpine,details:m}=w;
  if(track.hillclimb)return yield* climbFurniture(w)
  const half=track.width/2;
  const sign=plates(w);
  yield* timingGates(w);
  yield;
  for(let i=0;i<track.splits.length;i++){
    const p=track.sample(track.splits[i]);
    sign.put(p,half+1.04,1.44,.65,.82,12+i);
  }
  yield* barrierSteps(w);
  yield;
  if(alpine||w.pass){
    sign.put(track.sample(48),half+1.5,2.04,2.3,.77,6);
    if(w.pass)sign.put(track.sample(-55),half+1.54,1.92,1.86,.75,7);
    if(track.gallery){
      const p=track.sample(track.gallery[0]-38);
      sign.put(p,half+1.31,1.52,.88,.88,9);
      sign.put(p,half+1.31,2.5,1.03,1.03,8);
    }
    for(let s=81;s<track.length;s+=47){
      if(track.falls&&Math.abs(s-track.falls)<11)continue;
      if(track.gallery&&s>track.gallery[0]-1&&s<track.gallery[1]+1)continue;
      const p=track.sample(s);
      // Red snow poles mark the cut even above the tree line.
      const edge=w.pass?-(half+1.47):-valleySide(s)*(half+.99);
      m.active=w.course?.post(point(p,edge),.046,1.89,'post',6,151);
      m.box(point(p,edge,.84),.067,2,.067,p.heading,0xc4bda9);
      m.box(point(p,edge,1.68),.07,.42,.07,p.heading,0xb32818);
      m.active=null;
    }
    for(const [i,tile] of altitudeTiles.entries()){
      const altitude=(w.pass?1600:1800)+50*i;
      const p=track.points.find(a=>a.y+track.startAltitude>altitude);
      if(!p) continue;
      const d=half+.93;
      m.active=w.course?.box(point(p,d),.475,.34,.935,p.heading,'stone',140,5000);
      m.box(point(p,d,.35),.47,1.12,.33,p.heading,0xdedbc8);
      m.box(point(p,d,.84),.475,.19,.34,p.heading,0xae3020);
      sign.put(p,d,.55,.457,.76,tile,false,-.181);
      m.active=null;
    }
  } else if(w.steppe){
    sign.put(track.sample(48),half+1.77,1.81,2.34,.81,4);
    sign.put(track.sample(2647),half+1.68,1.81,2.47,.85,5);
  } else if(w.gorge){
    sign.put(track.sample(54),half+1.67,1.91,2.6,.89,4);
    sign.put(track.sample(278),half+1.53,1.87,2.03,1.32,10);
    sign.put(track.sample(300),half+1.05,1.65,.85,.85,9);
    sign.put(track.sample(2976),half+1.67,1.91,2.6,.89,5);
  } else if(track.dam){
    sign.put(track.sample(58),half+1.77,1.91,2.6,.89,4);
    for(const [i,{from}] of track.tunnels.entries()){
      sign.put(track.sample(from-46),half+1.86,1.96,2.03,1.12,10+i);
      sign.put(track.sample(from-24),half+1.2,1.65,.85,.85,9);
    }
    sign.put(track.sample(2452),half+1.86,1.96,2.3,1.27,3);
    sign.put(track.sample(3204),half+1.67,1.91,2.6,.89,5);
    directions(w,sign);
  } else if(forest){
    sign.put(track.sample(53),half+1.5,1.71,2.3,.77,7);
  } else {
    sign.put(track.sample(66),half+1.67,1.91,2.6,.89,4);
    sign.put(track.sample(1680),half+1.67,1.91,2.6,.89,5);
  }
  for(let s=34-4*(forest?34:22);s<track.length+116;s+=forest?34:22){
    if(w.gorge&&((s>235&&s<334)||(s>1170&&s<2881)))continue;
    if(s<34&&s>-31||s>track.length-12&&s<track.length+29)continue;
    if(track.falls&&Math.abs(s-track.falls)<13)continue;
    if(track.gallery&&s>track.gallery[0]-1&&s<track.gallery[1]+1)continue;
    if(track.bridge&&s>track.bridge[0]-6&&s<track.bridge[1]+6)continue;
    if(noVerge(track,s,3))continue;
    const p=track.sample(s);
    for(const side of alpine?[-valleySide(s)]:[-1,1]){
      const d=(half+(forest?1.07:.89))*side;
      if(w.hamlet){
        const q=point(p,d);
        if(w.hamlet.clear(q.x,q.z,1.19))continue;
      }
      m.active=w.course?.post(point(p,d),.077,.864,'post',9,241);
      m.box(point(p,d,.342),.135,1.05,.094,p.heading,0xe5e4d7);
      m.box(point(p,d,.642),.141,.272,.098,p.heading,0x252928);
      m.box(point(p,d,.64,-.054),.08,.099,.022,p.heading,side===1?0xc52616:0xe3e0cf);
      m.active=null;
    }
  }
  for(const n of track.notes) {
    if(n.severity>4&&!n.hairpin)continue;
    const side=n.dir==='left'?1:-1;
    const howMany=n.hairpin?6:n.severity<3?4:2;
    for(let k=0;k<howMany;k++){
      const p=track.sample(n.s+n.len*(.19+.57*k/(howMany-1)));
      const d=side*(half+(alpine?1.35:1.55));
      sign.put(p,d,1.43,.68,.78,side===1?1:0);
    }
    if(n.hairpin)sign.put(track.sample(n.s-32),half+1.13,1.37,.74,.72,8);
  }
  sign.finish();
}
