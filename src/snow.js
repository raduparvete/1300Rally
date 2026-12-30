import {noise} from './noise.js'
import {surfaceKind} from './surfaces.js'

// What lies on a winter road, in road metres. The tyres, the road mesh and
// its shader all ask here, so a black patch of ice is as slippery as it looks.
// Nothing in it changes with time. The tracks cars cut are in RoadHistory.
const clamp=(x,a,b)=>x<a?a:x>b?b:x
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

// Recce notes for each winter road. Columns are the station, the share of
// the wheel tracks still under snow, loose snow beside them in metres, thaw,
// mud, a general tendency to ice, and the height of the ploughed bank. An
// eighth column below one stands for a road with few wheel tracks.
const recce={
  sighisoara:{
    line:[
      [-240,.86,.085,.05,.05,.12,.17],
      [0,.8,.075,.06,.08,.12,.2],
      [330,.76,.1,.05,.1,.1,.19],
      [560,.74,.09,.07,.16,.16,.22],
      [690,.5,.06,.14,.52,.2,.25],
      [1010,.46,.055,.18,.62,.3,.28],
      [1330,.45,.05,.2,.66,.26,.29],
      [1620,.42,.05,.24,.7,.16,.28],
      [1776,.4,.045,.3,.55,.2,.33],
      [1806,.5,.04,.42,.04,.3,.36],
      [1950,.56,.045,.34,0,.44,.38],
      [2090,.44,.035,.62,0,.16,.4],
      [2296,.44,.04,.5,0,.22,.38],
      [2400,.42,.035,.46,0,.24,.34],
      [2600,.46,.04,.36,0,.26,.32],
      [2790,.42,.035,.36,0,.24,.3],
      [2960,.38,.035,.32,0,.2,.27],
      [3046,.3,.03,.36,0,.16,.22],
      [3110,.4,.03,.34,0,.24,.2],
      [3186,.52,.035,.42,0,.22,.34],
      [3246,.4,.03,.5,0,.16,.26],
      [3292,.36,.025,.6,0,.26,.22],
      [3372,.42,.03,.66,0,.24,.3],
      [3470,.46,.03,.7,0,.18,.38],
      [3580,.4,.025,.84,0,.12,.42],
      [3868,.38,.025,.86,0,.12,.42],
      [4210,.4,.03,.8,0,.14,.4]
    ],
    // Ice the driver has to know about: seepage across the hairpins, the
    // stream bridge, eaves that drip on the citadel and the shaded kerb of
    // the main street. Station, offset, half length, half width, skew.
    ice:[
      [612,.5,9,.9,.7],[946,-.8,10,1.1,-.6],[1078,.4,9,1.6,.5],[1124,-.5,7.5,1.5,-.4],[1262,-.9,8,1,.8],
      [1372,.6,8,1.4,.4],[1582,-1.1,10,.9,-.7],[1801,.3,8,1.6,.6],[1943,-.2,12,2.1,.3],[2016,1.2,13,.8,1.1],
      [2192,-1.3,11,.8,-.9],[2299,.4,8,1.5,.5],[2391,-.6,7,1.3,.4],[2512,.9,12,.8,.9],[2688,-1,10,.9,-.8],
      [2803,.5,7,1.2,.4],[2921,1.1,9,.7,.6],[3079,-.9,7,.9,-.5],[3196,.9,8,1.4,.7],[3297,-1.1,10,.9,.4],
      [3338,.9,7,.8,-.6],[3399,.2,8,1.7,.5],[3441,-.7,6.5,1.3,.4],[3522,1,11,.9,.8],[3648,-1.3,15,.9,1],
      [3742,1.2,13,.8,-.9],[3829,-.4,10,1.1,.7]
    ]
  }
}
const cache=new WeakMap()
function notes(track){
  let r=cache.get(track)
  if(!r)cache.set(track,r=track.recce??recce[track.id]??recce.sighisoara)
  return r
}

// The same patches for the co-driver.
export const iceCalls=track=>track.winter?notes(track).ice??[]:[]

// Snow does not fall under an arch. Wheels carry a little way in.
export function underArch(track,s){
  let cover=0
  if(track.passages)for(const p of track.passages)
    if(s>p.from-3&&s<p.to+3)cover=Math.max(cover,smooth(-1.4,2.6,Math.min(s-p.from,p.to-s)))
  return cover
}

// Everything that is the same right across the road. The mesh and the map for
// the shader ask for dozens of points in a row, so the last row is kept.
const row={track:null,s:0,now:new Float64Array(7),kind:'',long:0,under:0,wander:0,older:0,drift:0,ice:[],
  sides:[{known:false,room:0,lump:0,gap:0},{known:false,room:0,lump:0,gap:0}]}
function rowAt(track,s){
  if(row.track===track&&row.s===s)return row
  const {line,ice}=notes(track)
  let i=1
  while(i<line.length-1&&line[i][0]<s)i++
  const a=line[i-1],b=line[i],t=clamp((s-a[0])/(b[0]-a[0]),0,1)
  for(let k=0;k<7;k++)row.now[k]=mix(a[k+1]??1,b[k+1]??1,t)
  row.track=track;row.s=s
  row.kind=surfaceKind(track,s)
  row.long=noise(s*.021+9,29.3)-.5
  row.under=underArch(track,s)
  row.wander=.56*(noise(s*.019,41.3)-.5)+.17*(noise(s*.083,7.9)-.5)
  row.older=1.5*(noise(s*.011,63.1)-.5)
  row.drift=track.id==='sighisoara'&&s<640?smooth(.6,.83,noise(s*.0163,88.4)):0
  row.ice.length=0
  for(const p of ice)if(Math.abs(s-p[0])<=p[2]*1.3+3)row.ice.push(p)
  row.sides[0].known=row.sides[1].known=false
  return row
}
function sideAt(r,side){
  const e=r.sides[side<0?0:1]
  if(e.known)return e
  const {track,s}=r
  e.known=true
  e.room=track.room?track.room(s,side):25
  e.lump=noise(s*.29+side*17,3.3)
  e.gap=.2+.8*smooth(.27,.41,noise(s*.047+side*31,19.7))
  return e
}

// The traffic keeps to one pair of wheel tracks. It wanders a little, and
// older, half-filled tracks run beside it.
function wheelTrack({wander,older:shift},d,ragged){
  const path=Math.abs(Math.abs(d-wander)-.69)
  const older=Math.abs(Math.abs(d-wander-shift)-.74)
  const fresh=1-smooth(.12,.4,path+.17*ragged)
  return Math.max(fresh,.52*(1-smooth(.09,.36,older+.2*ragged)))
}

export const newSnow=()=>({kind:'',bare:0,packed:0,loose:0,slush:0,ice:0,mud:0,depth:0,level:0,firm:0,wear:0,wet:0})
export function snowAt(track,s,d,out=newSnow()){
  const r=rowAt(track,s),{now,kind,long,under}=r
  const keep=now[0],lying=now[1],thaw=now[2],mire=now[3],glaze=now[4],traffic=now[6]
  const half=track.width*.5,gravel=kind==='gravel'
  const ragged=noise(s*.93+d*.21,d*2.3+17)-.5,fine=noise(s*3.3,d*4.1+5)-.5
  const patch=noise(s*.052,d*.19+11.7)-.5
  const beyond=Math.max(0,Math.abs(d)-half),verge=smooth(-.1,.55,beyond)
  const wear=wheelTrack(r,d,ragged)*(1-verge)*traffic
  // Share of the ground that still has something white or grey on it.
  let cover=mix(1,clamp(keep+.82*patch+.5*long+.24*ragged,0,1),wear)
  cover*=1-under*(.9+.1*fine)
  // Meltwater gathers in the tracks and along the gutters.
  const gutter=smooth(half-1.1,half-.35,Math.abs(d))*(1-verge)*(gravel?.3:1)
  let slush=cover*clamp(thaw*(.24+1.2*wear+.5*gutter)+.36*ragged*thaw+.3*patch*thaw,0,.97)
  let mud=gravel?(1-verge)*clamp(mire*(.2+1.02*wear)+.5*ragged*mire+.42*patch*mire,0,.97):0
  // Mud works up through what is left of the snow, and over the bare stones.
  if(mud+slush>1)slush=1-mud
  const snow=Math.max(0,cover-slush-mud*cover)
  // Between the tracks a passing sump keeps the top off. Beside them the
  // snow lies as it fell, and drifts across the open plateau.
  const beside=clamp(1-wear*1.25,0,1)
  const drift=r.drift?r.drift*(.5+noise(s*.1,d*.4)):0
  const open=verge*(gravel?1:.12)
  const fluff=clamp(beside*(.34+6.4*Math.min(.09,lying)+.36*smooth(.35,1,Math.abs(d)/half)+.42*fine+.32*patch)+.75*drift*(1-.55*wear),0,.97)
  let loose=snow*mix(fluff,.9,open),packed=snow-snow*mix(fluff,.9,open)
  // Ice needs water and a hard frost. Fresh powder hides some of it.
  let ice=0
  if(!under){
    for(const [at,x,length,width,skew] of r.ice){
      const across=(d-x)/width,along=(s-at-skew*(d-x))/length
      ice=Math.max(ice,.94*(1-smooth(.62,1.04,Math.hypot(across,along)+.42*ragged+.2*patch)))
    }
    ice=Math.max(ice,.86*smooth(.8-.17*glaze,.93-.1*glaze,noise(s*.127+3,d*.47+77)+.16*ragged)*smooth(0,.2,glaze))
    ice*=(1-.55*loose)*(1-.85*verge)*(1-.62*mud)
  }
  const rest=1-ice
  loose*=rest;packed*=rest;slush*=rest;mud*=rest
  out.kind=kind
  out.ice=ice;out.loose=loose;out.packed=packed;out.slush=slush;out.mud=mud
  out.bare=Math.max(0,1-ice-loose-packed-slush-mud)
  out.wear=wear
  // Depths in metres. A wheel compresses the loose part and rides on the rest.
  const meadow=.155+.075*(noise(s*.07,d*.13+3)-.5)
  const powder=mix(lying*(.62+.75*noise(s*.24,d*.8+31))+.115*drift*(1-.6*wear),gravel?meadow:.045,verge)
  out.depth=powder*smooth(0,.62,loose)*(1-under)
  const crust=(packed*(.03+.012*fine)+ice*.012+slush*.011)*(1-.5*wear)
  out.firm=crust+.24*out.depth
  out.level=crust+out.depth
  out.wet=clamp(slush+.62*mud+out.bare*(kind==='gravel'?.55:.8)*(1-.7*under)+.25*ice,0,1)
  return out
}

// The plough and the shovels leave a ridge along each side. In a narrow
// street it lies against the wall. It stops at doors, gates and arches.
export function bankHeight(track,s,d){
  const r=rowAt(track,s),bank=r.now[5],half=track.width*.5
  const side=d<0?-1:1,a=Math.abs(d),{room,lump,gap}=sideAt(r,side)
  const outer=Math.min(half+1.42,room),width=1.42*clamp((room-1.55)/2.4,.26,1),inner=outer-width
  if(a<=inner||a>half+3.2)return 0
  const small=noise(s*1.55+side*41,a*2.1)-.5
  const tall=bank*(.58+.78*lump+.24*small)*gap*clamp(.3+.7*(room-1.9)/1.9,.24,1)*(1-r.under)
  const u=(a-inner)/width
  // Against a wall it only has one face.
  if(room<half+1.42)return tall*smooth(0,.86,u+.09*small)
  return tall*smooth(0,.47,u+.07*small)*(1-smooth(.6,1.24,u))
}
// Height of the snow a car's underside meets, above the bare ground.
export const snowDepth=(track,s,d)=>snowAt(track,s,d,probe).level+bankHeight(track,s,d)
const probe=newSnow()
