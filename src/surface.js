import {isGravel} from './surfaces.js'
import {noise} from './noise.js'
import {clamp} from './stages.js'

export const smooth=(a,b,v)=>{
  const t=clamp((v-a)/(b-a),0,1)
  return t*t*(3-2*t)
}

// The open side of the snow gallery stays damp. Water carried in by tyres
// dries out over a few metres. Match the same gradient in the road shader.
export function coverAt(track,s){
  const span=track.gallery
  if(span)return smooth(-1.6,4.6,Math.min(s-span[0],span[1]-s))
  let cover=0
  if(track.tunnels)for(const {from,to} of track.tunnels)cover=Math.max(cover,smooth(-1.6,4.6,Math.min(s-from,to-s)))
  if(track.passages)for(const {from,to} of track.passages)cover=Math.max(cover,smooth(-.8,1.6,Math.min(s-from,to-s)))
  return cover
}
// Daylight that a roof keeps off the car on top of the shade that its
// surroundings cast on it anyway. The houses around a town gate are part of
// that shade, so driving under one of them must not dim the paint twice.
export const roofAt=(track,s)=>track.gallery||track.tunnels?coverAt(track,s):0
// Tunnels, bridges and the crest have no soft edge to plant or to post.
export const noVerge=(track,s,margin=1)=>!!track.decks&&
  (track.tunnels.some(t=>s>t.from-margin&&s<t.to+margin)||track.decks.some(b=>s>b.from-margin&&s<b.to+margin))
// 1 where a bridge or the crest of the dam carries the road clear of the ground.
export function deckAt(track,s){
  if(track.bridge)return smooth(-1.5,0,Math.min(s-track.bridge[0],track.bridge[1]-s))
  let deck=0
  if(track.decks)for(const {from,to} of track.decks)deck=Math.max(deck,smooth(-1.5,0,Math.min(s-from,to-s)))
  return deck
}
// Station, lateral centre, radii, skew and level of the two remaining
// flows above the cloud. The film and the deeper survey use the same beds.
export const springRunoff=[3526,.15,2.24,3.58,-1.21,.78]
export const ridgeRunoff=[[2860,.32,4.35,3.16,-.95,.788],springRunoff]

function ridgeFilm(s,d){
  if(s<2370)return 1
  // The crown and the windward shoulder dry first. The edge under the
  // cut bank and the sheltered dips hold moisture for longer. Use road
  // coordinates so all four patches, the camera and replays agree.
  const shelter=smooth(1.68,3.27,-d)
  const verge=smooth(2.1,3.3,Math.abs(d))
  const breeze=noise(s*.018,73.43+d*.27)
  const patch=noise(s*.107,43+d*.86)
  const exposure=smooth(2410,3040,s+101*(breeze-.62)+41*(patch-.5)-136*shelter-40*verge)
  let film=1-exposure*(.986-.09*verge-.14*shelter-.054*patch)
  for(const [centre,x,a,b,skew] of ridgeRunoff){
    if(Math.abs(s-centre)>26)continue
    const across=d-x
    const fall=s-centre-across*skew
    // A damp apron extends beyond standing water, especially downhill.
    const radius=Math.abs(fall)/a*(fall<0?.65:1)
    const stream=1-smooth(.71,1.92,radius+.18*(across/b)**2+.36*(patch-.5))
    film=Math.max(film,stream)
  }
  return film
}

export function roadWetness(track,s,d,wet){
  if(track.id==='transalpina')return wet*ridgeFilm(s,clamp(d,-track.width*.5,track.width*.5))
  const dry=track.id==='bicaz'||track.tunnels?.943:.81-.52*smooth(1.8,5.2,-d)
  return wet*(1-coverAt(track,s)*dry)
}

// The low parts of the carriageway gather water. The compacted line crosses
// the road gradually between corners. Use world distances in metres for both
// the tyre and the mesh, including the coarse rut shape on gravel.
export function bedSample(s,d,half,gravel,out={},track){
  const edge=smooth(half-.5,half,Math.abs(d))
  const heavy=noise(s*.039,12.7)
  const transverse=noise(s*.021,19.3)
  const waviness=noise(s*.184+d*.015,23.1)
  const shift=1.32*(transverse-.5)+.46*(heavy-.5)+.073*(waviness-.5)
  const path=gravel?Math.abs(d-shift):Math.abs(Math.abs(d+shift*.2)-half*.5)
  const trace=path-.742+.04*(waviness-.5)
  const groove=1-smooth(.014,gravel?.52:.37,Math.abs(path-.742)+.091*(waviness-.5))
  const rut=groove*(.19+.81*smooth(.17,.8,heavy))
  const coarse=noise(d*1.12,s*.71)-.5
  const hummock=noise(d*.35,s*.25)-.5
  const hollow=noise(d*.63+3,s*.275+19)
  const pool=noise(d*.53,s*.088)-.5
  const trough=.431+.39*pool-.27*hummock+.22*(hollow-.5)+.167*rut-.13*coarse+.063*edge
  out.rut=rut
  out.trace=trace
  out.level=trough
  out.kerb=0
  out.height=.02*(1-(d/half)**2)+coarse*(gravel?.028:.006)+
    hummock*(gravel?.034:.011)-(gravel?.024:.003)*rut-edge*.016
  if(gravel){
    // Graded wheel paths keep a narrow, compacted tread and a loose ridge
    // on either edge. The trough gets deeper after heavier traffic.
    const lip=smooth(.087,.19,Math.abs(trace))*(1-smooth(.22,.37,Math.abs(trace)))
    out.height+=lip*(.003+.011*rut)
  }else if(track?.kerbs&&Math.abs(d)>half-.96){
    // The paint, tyre contact and rain survey all use this same tapered
    // shoulder. Two-metre blocks have a low, rounded rib at the centre.
    for(const [a,b,side] of track.kerbs){
      if(s<=a||s>=b||d*side<=0)continue
      out.kerb=smooth(0,6,Math.min(s-a,b-s))*smooth(half-.96,half-.55,d*side)
      out.height+=out.kerb*(.014+.006*Math.cos(Math.PI*s))
      out.level-=out.kerb*.19
      break
    }
  }
  // Carry the same tyre grooves through the timing stripe in both the
  // contact solver and the rendered mesh. Keep the two noise fields in
  // phase for the last few metres, without tapering to a flat road.
  if(track?.circuit&&s>track.length-8){
    const t=smooth(-8,0,s-track.length)
    const b=bedSample(s-track.length,d,half,gravel,seam)
    out.height+=(b.height-out.height)*t
    out.rut+=(b.rut-out.rut)*t
    out.trace+=(b.trace-out.trace)*t
    out.level+=(b.level-out.level)*t
  }
  return out
}
// Steel expansion joints at the two ends of the bridge. The 130 mm central
// strip projects just above the gravel, with a damp seam on either side.
export function jointHeight(track,s){
  if(!track.bridge)return 0
  const [a,b]=track.bridge
  const d=Math.min(Math.abs(s-a),Math.abs(s-b))
  return .014*(1-smooth(.05,.106,d))-.008*(1-smooth(.032,.077,Math.abs(d-.151)))
}

export function roadHeight(d,s,half,gravel,track){
  return bedSample(s,d,half,gravel,spare,track).height
}
const spare={},seam={}
export function roadWater(level,wetness){
  return smooth(.577,.629,level+.42*(wetness-1))*wetness
}

// Depth and rough lip of a single pothole before standing water fills it.
export function hollowDepth(h,d,s,gravel,out={}){
  const u=(d-h.d)/h.a,v=(s-h.s)/h.b
  const lobe=noise(d*5.8,s*4.6)-.5
  const grit=noise(d*24,s*21)-.5
  const r=Math.hypot(u,v)*(1+.29*lobe+.18*grit)
  const bowl=1-smooth(gravel?.32:.61,1.01,r)
  const rim=smooth(.56,.85,r)*(1-smooth(.97,1.43,r))
  const drop=bowl>0?bowl*h.depth*(1-.38*r*r+grit*.12*r):0
  out.lip=rim*(1-bowl)*(.003+.007*grit+.003*lobe)
  out.depth=drop
  out.bowl=bowl
  out.rim=rim
  return out
}

// Water drains over the low side of a banked road. A deep depression can
// retain a level pool while an identical one on a steep grade stays empty.
export function damageSites(track,wet){
  const height=(d,s)=>{
    const p=track.sample(s);
    return p.y+d*p.bank+roadHeight(d,s,track.width*.5,isGravel(track,s),track);
  };
  return (track.potholes||[]).map(h=>{
    let level=-Infinity;
    if(wet&&track.points&&coverAt(track,h.s)<.75&&roadWetness(track,h.s,h.d,1)>.25){
      level=height(h.d,h.s)-h.depth*(.34+.31*noise(h.s,3));
      for(let j=0;j<20;j++){
        const a=j*Math.PI/10;
        const sill=height(h.d+h.a*Math.sin(a),h.s+h.b*Math.cos(a));
        level=Math.min(level,sill-.009);
      }
    }
    return {...h,level};
  });
}
