import * as T from 'three'
import {point,geometry,color,noise} from './core.js'
import {Textiles,paintedCloth} from './textiles.js'
import {strawMaterial,hayBarrier} from './straw.js'
import {roadHeight} from '../surface.js'
import {snowDepth} from '../snow.js'
import {isGravel} from '../surfaces.js'
import {receiveLamps} from './lamps.js'

// Painted across the camber and both ruts. Follow the actual one-metre
// pavement mesh so the timing marks lie on the road even on gravel.
function marks(w,s,finish){
  const half=w.track.width*.5
  const p=[],col=[],idx=[]
  const count=finish?24:1,depth=finish?2:1,span=half*2/count
  const nx=finish?3:84
  const length=finish?span:.134
  for(let i=0;i<count;i++)for(let j=0;j<depth;j++){
    const dark=(i+j)%2
    for(let n=0;n<=nx;n++){
      const d=(i+n/nx)*span-half
      const start=p.length/3
      for(let end=0;end<2;end++){
        const station=s+length*(j+end-depth*.5)
        const height=w.track.winter?
          roadHeight(d,station,half,isGravel(w.track,station),w.track)+snowDepth(w.track,station,d):
          roadHeight(d,station,half,w.gravel)
        const q=point(w.track.sample(station),d,height+.005)
        p.push(q.x,q.y,q.z)
        const brightness=.54+.35*noise(d*8,station*16)
        col.push(...color(dark?0x191914:0xe9e6d3,brightness))
      }
      if(n)idx.push(start-2,start,start-1,start-1,start,start+1)
    }
  }
  const mat=new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  mat.onBeforeCompile=shader=>receiveLamps(shader,w,1.3)
  const paint=new T.Mesh(geometry(p,idx,col),mat)
  paint.name=finish?'Finish line':'Starting line'
  paint.receiveShadow=true
  w.put(paint,146)
}

export function* timingGates(w){
  const {track,details:m}=w,half=track.width*.5
  const print=paintedCloth(w),straw=strawMaterial(w)
  const pair=[]
  const ground=(s,d,up=0)=>{
    const q=point(track.sample(s),d)
    q.y=w.ground(q.x,q.z)+up
    return q
  }
  const rope=(a,b,width=.012)=>w.cables?.run([a,b],width)
  for(const finish of [false,true]){
    yield
    const s=finish?track.length:9
    const base=track.sample(s)
    const cloth=new Textiles(w,print,s*.015)
    const bales=hayBarrier(w,straw,s)
    pair.push({cloth,s})
    const at=(d,h,r=0)=>point(base,d,h,r)
    const gap=half+1.236
    const span=gap-.15
    const top=4.64
    const height=1.04
    cloth.put(finish?'finish':'start',at(-span,top-height),at(span,top-height),height,
      {cols:91,rows:10,sag:.248,luff:.051,motion:.126})
    for(const side of [-1,1]){
      const d=side*gap,tilt=side*.035
      const atPost=(y,r=0)=>at(d+y*tilt*.3,y,r)
      w.course?.post(atPost(0),.085,4.87,'timber')
      // Tapered pole, paint bands, collars, stays and lashings.
      for(let i=0;i<18;i++){
        const h=.29,low=i*h-.25
        const hue=i<8?(i%2?0xa82d21:0xe8dec9):i%2?0x938271:0x9b8c76
        const k=.153-.0026*i
        m.beam(atPost(low),atPost(low+h+.002),k,k,hue)
      }
      for(const lift of [top-height,top]){
        const end=at(side*span,lift)
        m.box(atPost(lift),.173,.084,.173,base.heading,0x443b34)
        for(const z of [-.034,.034])rope(atPost(lift,z),end,.021)
        m.box(atPost(lift-.15),.145,.037,.145,base.heading,0x383736)
      }
      for(const f of [-1,1]){
        const r=s+f*2.35
        const x=d+side*(w.alpine&&side<0?.94:1.524)
        const peg=ground(r,x,.24)
        m.beam(ground(r,x,-.18),peg,.054,.054,0x826443)
        rope(atPost(top-.15,f*.04),peg,.015)
      }
      // The blue band stays at the hoist. Both flags fly downwind,
      // including when the wind blows in across the arch.
      const length=w.forest?1.19:1.42
      const wind=w.alpine?1:-1
      const fly=atPost(top+.19)
      const outside=fly.clone().add(point({...base,x:0,y:0,z:0,slope:0},wind*length*.901,0,.4*length))
      const mast=atPost(5.96)
      m.beam(atPost(4.77),mast,.053,.055,0xa19b88)
      m.box(mast,.078,.091,.077,base.heading,0xccaf6c)
      cloth.put('flag',fly,outside,length*.635,{fly:true,cols:26,rows:9,luff:.132,
        motion:w.alpine?.34:.27,sag:w.forest?.28:.145})
      bales.stack(track.sample(s-.67),d,2)
      bales.stack(track.sample(s+.57),d,2,side*.037)
      bales.stack(track.sample(s-1.79),d+side*.07,1,side*.064)

      // Fences face inwards. Front and back printing follows the reader.
      for(const group of [-1,1]){
        const behind=group<0
        const from=finish?(behind?-14.2:3.1):(behind?-22.1:3.3)
        const sections=finish?(behind?3:6):(behind?6:3)
        const interval=3.46
        const edge=side*(half+(w.alpine&&side<0?1.93:2.26))
        let prev
        for(let i=0;i<=sections;i++){
          const station=s+from+i*interval
          const q=edge+side*(.139*Math.sin(i*1.67)+.119*noise(station,side))
          const h=1.021+.102*noise(station,1)
          const peg=ground(station,q,h)
          m.beam(ground(station,q,-.18),peg,.067,.067,0x84644a)
          const pin=ground(station,q,.953)
          m.box(pin,.077,.064,.071,base.heading,0xe3cdab)
          if(prev){
            const reverse=side>0
            const a=reverse?pin:prev,b=reverse?prev:pin
            const ad=behind?(finish?i===1:i===2||i===4):i===1||i===3
            if(ad){
              const slot=(i===1||i===4)?'dacia':'route'
              cloth.put(slot,a.clone().addScaledVector(up,-.747),b.clone().addScaledVector(up,-.747),
                .77,{cols:27,rows:5,sag:.065,luff:.024,motion:.046})
            }else{
              cloth.put('ribbon',a,b,.069,{cols:17,rows:1,sag:.116,luff:.014,motion:.039})
            }
          }
          prev=pin
        }
      }
    }
    function board(k,side,print,height=.735,lift=1.35){
      const offset=side*(half+1.398)
      const aim=track.sample(k)
      const post=ground(k,offset,lift)
      const horizontal=new T.Vector3(Math.cos(aim.heading),0,Math.sin(aim.heading))
      const behind=new T.Vector3(Math.sin(aim.heading),0,-Math.cos(aim.heading))
      m.beam(ground(k,offset,-.13),post,.061,.071,0x5b4836)
      const c=post.clone().addScaledVector(up,-height*.5).addScaledVector(behind,-.047)
      m.box(c,height+.036,height+.036,.031,aim.heading,0x453e30)
      const start=c.clone().addScaledVector(up,-height*.5).addScaledVector(behind,-.02)
      cloth.put(print,start.clone().addScaledVector(horizontal,-height*.5),start.clone().addScaledVector(horizontal,height*.5),
        height,{cols:1,rows:1,plain:true})
    }
    if(finish){
      for(const side of [-1,1]){
        board(s-101,side,'warning',.796,1.51)
        board(s-3.72,side,'stop')
      }
    }else{
      board(2.42,1,'go',.68,1.25)
      const a=ground(s-2.85,-half-1.95,.79)
      const b=ground(s-2.85,-half-.55,.79)
      a.y=b.y=(a.y+b.y)*.5
      for(const q of [a,b])m.beam(q.clone().addScaledVector(up,-1.03),q.clone().addScaledVector(up,.59),.052,.052,0x71583d)
      cloth.put('club',a,b,.57,{cols:12,rows:3,sag:.016,luff:.014,motion:.024})
    }
    cloth.bake()
    bales.finish()
    marks(w,finish?s:2.21,finish)
  }
  w.waveFlags=(s,time)=>{
    for(const gate of pair){
      const distance=Math.abs(gate.s-s)
      if(distance>170)continue
      gate.cloth.update(distance<48?time:Math.floor(time*15)/15)
    }
  }
}
const up=new T.Vector3(0,1,0)
