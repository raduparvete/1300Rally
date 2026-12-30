import {isGravel} from './surfaces.js'
import {clamp} from './stages.js'
import {smooth} from './surface.js'
import {liaisonLength} from './liaison.js'

// One strip per two metres. Each strip fits one texture row and is cheap
// to copy on first contact after a tape checkpoint. Unvisited and clean
// asphalt allocate no strips on the CPU. R records rubber/ruts. G records
// loose material. B is its water content. A adds grit around thrown clods.
export const columns=160,rows=12,bytes=columns*rows*4
export function layout(track){
  const circuit=!!track.circuit,pad=circuit?0:8
  const length=track.length+(circuit?0:pad+liaisonLength)
  const count=Math.max(1,Math.min(2048,Math.ceil(length/2)))
  return {count,pad,along:rows*count/length,across:track.circuit?10:12,loop:circuit?track.length:0}
}
const wrap=(s,len)=>len?s-len*Math.floor(s/len):s
const noise=k=>{
  k=Math.imul(k^(k>>>16),0x45d9f3b)
  k=Math.imul(k^(k>>>16),0x45d9f3b)
  return ((k^(k>>>16))>>>0)/4294967296
}

export class RoadHistory{
  #owned=new Set()
  #pages=[]
  get pages(){return this.#pages}
  constructor(track){
    if(track)Object.assign(this,layout(track))
    this.flying=[]
    this.serial=0
    this.revision=0
  }
  fork(){
    const copy=Object.assign(new RoadHistory(),this)
    this.#owned.clear()
    copy.#pages=this.#pages.slice()
    copy.flying=this.flying.slice()
    return copy
  }
  edit(index){
    let p=this.#pages[index]
    if(!this.#owned.has(index)){
      this.#owned.add(index)
      p=this.#pages[index]={ink:p?p.ink.slice():new Uint8Array(bytes),stones:p?p.stones.slice():[],version:0}
    }
    p.version=++this.revision
    return p
  }
  // Sample the material on the next tyre pass without depending on the GPU.
  grit(s,x){
    if(!this.revision)return 0
    const ix=Math.floor(x*this.across+columns/2)
    if(ix<0||ix>=columns)return 0
    const row=Math.floor((wrap(s,this.loop)+this.pad)*this.along)
    const p=this.#pages[Math.floor(row/rows)]
    return p?p.ink[((row%rows)*columns+ix)*4+1]/255:0
  }
  // How firmly earlier wheels have pressed the snow here.
  pressed(s,x){
    if(!this.revision)return 0
    const ix=Math.floor(x*this.across+columns/2)
    if(ix<0||ix>=columns)return 0
    const row=Math.floor((wrap(s,this.loop)+this.pad)*this.along)
    const p=this.#pages[Math.floor(row/rows)]
    return p?p.ink[((row%rows)*columns+ix)*4]/255:0
  }
  dab(s,x,rubber,grit,wet,spread=0){
    const column=x*this.across+columns/2-.5
    if(column<-2||column>columns+1)return
    const row=Math.floor((wrap(s,this.loop)+this.pad)*this.along)
    if(row<0||row>=this.count*rows)return
    const index=Math.floor(row/rows),p=this.edit(index)
    const width=1.5+spread
    const start=Math.max(0,Math.ceil(column-width)),end=Math.min(columns-1,Math.floor(column+width))
    for(let i=start;i<=end;i++){
      const n=((row%rows)*columns+i)*4
      const w=Math.min(1,width-Math.abs(i-column))
      p.ink[n]=Math.max(p.ink[n],Math.round(w*rubber*255))
      const bulk=Math.round(w*grit*255)
      if(bulk>p.ink[n+1]){
        p.ink[n+1]=bulk
        p.ink[n+2]=Math.round(255*wet)
      }
      if(spread)p.ink[n+3]=Math.max(p.ink[n+3],bulk)
    }
    return p
  }
  throwDirt(tyre,at,ds,speed,amount){
    const seed=++this.serial*13
    const wet=tyre.wet
    const life=.22+.29*noise(seed)+.087*amount
    const sign=Math.sign(tyre.across)
    // The inside wheels fling stones across the edge line. The sideways
    // component of a slide fans them further onto the surface.
    const side=sign*(.73+noise(seed+1)*4.7)+clamp(tyre.vy||0,-8,8)*.21
    const x=tyre.across-side*life
    const along=clamp(ds,-37,37)*(.13+.28*noise(seed+2))-Math.sign(ds)*noise(seed+3)*1.46
    const end=tyre.station+along*life
    const size=.009+noise(seed+4)**2*(.022+.019*wet+.013*amount)
    const force=clamp((.36+speed*.017)*(.53+amount*.47),.13,1)
    this.flying.push({at,life,start:tyre.station,edge:tyre.across,x,end,wet,size,force,seed})
  }
  land(at){
    if(!this.flying.length)return
    let write=0
    for(const k of this.flying){
      if(at<k.at+k.life){
        this.flying[write++]=k
        continue
      }
      const p=this.dab(k.end,k.x,0,k.force,k.wet,k.size*22)
      if(!p)continue
      // Retain a small physical scatter over the finer continuous imprint.
      if(p.stones.length<10)p.stones.push(k)
      else p.stones[k.seed%10]=k
    }
    this.flying.length=write
  }
}

export function recordRoad(v,dt){
  const road=v.history
  road.land(v.elapsed)
  const winter=!!v.track.winter
  if(v.excursion||v.field&&Math.abs(v.offset)>v.track.width*.5+(winter?3.3:2)){
    for(const t of v.tyres)t.lastPrint=null
    return
  }
  for(const t of v.tyres){
    const s=t.station,x=t.across,gravel=winter||isGravel(v.track,s)
    if(s==null||!Number.isFinite(x)||t.normal<.09||t.bare){
      t.lastPrint=null
      continue
    }
    const last=t.lastPrint
    t.lastPrint=s
    const dx=x-t.lastAcross
    t.lastAcross=x
    if(last==null)continue
    let ds=s-last
    if(road.loop)ds-=road.loop*Math.round(ds/road.loop)
    const dist=Math.hypot(dx,ds)
    if(dist<.0004||dist>dt*76+.15)continue
    const speed=dist/dt,load=clamp((t.normal-.09)*1.48,0,1)
    const slide=smooth(.82,7.1,Math.abs((t.vx??0)-t.speed)+Math.abs(t.vy??0)*.73)
    const skid=load*(slide*(gravel?.44:1)+(gravel?.5+.24*t.wet:0))
    // On a winter road the verge gives up snow, which the spray handles.
    const scoop=winter?0:t.shoulder*load
    // Dirt sticks longer to a wet tyre. Only a shoulder cut can load the
    // tread, so driving through a previous mark cannot create more material.
    t.coating=clamp((t.coating||0)*(1-Math.min(1,dist*(.16-.079*t.wet)))+dist*scoop*.83,0,1)
    const shed=t.coating*load
    if(speed>3.1&&(scoop>.13||shed>.2)){
      t.fling=(t.fling||0)+dist*(scoop*1.35+shed*.42)*(.6+slide)
      if(t.fling>.76){
        t.fling-=.76
        road.throwDirt(t,v.elapsed,ds/dt,speed,Math.max(scoop,shed))
      }
    }
    if(skid<.039&&shed<.043)continue
    // Sample along the diagonal, including sideways and reverse travel.
    // The steps are finer than an atlas cell even at top speed.
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(ds)*road.along,Math.abs(dx)*road.across)))
    for(let i=1;i<=steps;i++){
      const f=1-i/steps
      road.dab(s-ds*f,x-dx*f,Math.min(1,skid),shed,t.wet)
    }
  }
}
