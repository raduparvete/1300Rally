import {moveAcross} from './offroad.js'
import {railAt,clearance,loadRail} from './railDamage.js'
import {leaveRoad} from './excursion.js'
import {strike} from './damage.js'
import {clamp} from './stages.js'

// The centreline distances here are also used when the scenery is built.
export function railSections(track){
  if(track.circuit)return track.rails||[]
  if(track.id==='transalpina')return [
    [109,223,1],[336,535,1],[718,867,1],[952,1165,1],
    [1152,1311,-1],[1369,1547,1],[1640,1802,1],[1942,2183,1],
    [2221,2515,1],[2502,2692,-1],[2758,2988,1],[3047,3152,1],
    [3234,3342,1],[3418,3685,1],[3707,3834,1]
  ]
  if(track.id==='balea')return [
    [35,635,-1],[624,873,1],[864,1792,-1],[1780,1911,1],
    [1899,2106,-1],[2096,2192,1],[2181,track.length-14,-1],
    ...(track.falls?[[track.falls-12,track.falls+12,1]]:[])
  ]
  if(track.id==='bicaz')return [[94,186,1],[438,566,1],[604,727,-1],[773,877,1],[920,1011,-1],
    [1914,1945,1],[1971,2012,-1]]
  // Steel where the drop is worst. Rows of stone blocks fill the gaps.
  if(track.id==='vidraru')return [[96,330,1],[228,392,-1],[424,636,1],[704,936,1],[1044,1236,1],
    [1334,1530,1],[1614,1824,1],[2104,2246,1],[2334,2526,1],[3412,3636,-1],[3704,3844,-1]]
  // The old rails of the DN1E, between the low stone walls.
  if(track.id==='poiana')return [[328,406,-1],[416,470,-1],[1016,1450,-1],[1604,1688,1],[1698,1846,1],[2118,2394,1],[2990,3190,1],[3354,3510,1],
    [3812,3862,-1],[4044,4090,-1],[4134,4270,-1],[4320,4374,-1],[4500,4528,1]]
  if(track.id==='dobrogea')return [[403,509,-1],[1224,1321,1],[2181,2284,1]]
  if(track.id==='santa')return [[256,344,-1],[911,934,1],[979,1018,1],[1042,1092,-1],[1120,1192,-1],[1880,1952,-1]]
  if(track.id==='apuseni')return [[447,501,-1],[1298,1352,-1],[2130,2184,-1]]
  return []
}

export function valleySide(s){
  return s>=630&&s<869||s>=1786&&s<1905||s>=2101&&s<2186?1:-1
}

export function vergeMaterial(car,side){
  const span=car.track.bridge
  if(span&&car.s>=span[0]-3&&car.s<=span[1]+3)return 'steel'
  for(const [a,b,out] of car.rails)
    if(out===side&&car.s>=a&&car.s<=b)return 'steel'
  if(car.track.id==='balea'&&side!==valleySide(car.s))return 'rock'
  return 'earth'
}

// A side impact at a corner also produces a yaw impulse. Resolve that impulse
// at the contact point rather than replacing the car heading after a contact.
export function resolveVerge(v,dt){
  v.scrape*=Math.exp(-dt*12.7)
  const half=v.track.width*.5
  const outer=Math.sign(v.offset)
  const distance=Math.abs(v.offset)
  if(distance<half-1.6||distance>half+4.4||Math.abs(v.field?.along||0)>1)return
  const c=v.spec
  const cos=Math.cos(v.yaw),sin=Math.sin(v.yaw)
  const extent=Math.abs(cos)*(c.halfWidth??.814)+Math.abs(sin)*(c.halfLength??2.12)
  // After missing a rail end in the grass the car can approach the back
  // of the beam. Contact must push away from it, never across it.
  const centreRail=railAt(v,v.s,outer)
  const bow=centreRail?clearance(v,centreRail,v.s):0
  const inside=distance<=half+1.28+(Number.isFinite(bow)?bow:0)
  const side=inside?outer:-outer
  const fore=clamp(side*sin*7,-1,1)
  const reach=fore*(c.halfLength??2.12)
  const station=v.s+reach*cos-side*Math.sign(cos)*(c.halfWidth??.814)*sin
  const rail=railAt(v,station,outer)
  const span=v.track.bridge
  // In a loaded stage every post and span has its own contact shape.
  // Only solver-only tracks without roadside geometry need a proxy.
  const onBridge=!v.course?.deck&&span&&station>span[0]-1&&station<span[1]+1
  if(!rail&&!onBridge)return
  const material='steel'
  const deflection=rail?clearance(v,rail,station):0
  if(deflection===Infinity){
    if(!v.track.circuit&&distance>half+1.06&&distance<half+2.18&&outer*(v.u*sin+v.v*cos)>0)leaveRoad(v,outer)
    return
  }
  const edge=half+(onBridge?1.19:1.235+deflection)
  const excess=(inside?distance-edge:edge+.12-distance)+extent
  if(excess<0)return
  v.contactSurface=material
  v.hitSide=side
  // At grazing angles a larger length of the sill shares the impact.
  const lever=reach-(c.frontShare-.5)*c.wheelbase
  const arm=lever*cos-side*Math.abs(cos)*sin*(c.halfWidth??.814)
  const across=side*(v.u*sin+v.v*cos+v.rate*arm)
  const along=v.u*cos-v.v*sin
  v.scrape=Math.max(v.scrape,clamp(Math.abs(along)*.031+across*.065,0,1))
  const mass=1/(1/c.mass+arm*arm/c.inertia)
  const breakLoss=inside&&rail&&across>1.16?loadRail(v,rail,station,.5*mass*across**2,deflection):null
  const breakaway=breakLoss!==null
  if(!breakaway)moveAcross(v,-side*(excess+.001))
  if(across<=0)return
  const bounce=.08
  const impulse=(breakLoss??(1+bounce))*across*mass
  const loss=impulse/c.mass
  const severity=clamp(across/11,.13,1)
  if(across>1.17&&v.impact<.15){
    v.impact=severity
    v.impactCount++
  }
  const x=side*Math.sign(cos)*(c.halfWidth??.814)*(1-.82*clamp((Math.abs(sin)-.69)*3.2,0,1))
  strike(v,{x,z:-fore*(c.halfLength??2.12),nx:-side*cos,nz:side*sin,
    closing:across,delta:loss,along,material,breakaway})
  const friction=.245
  const resistance=Math.min(Math.abs(along),loss*friction+dt*.14*Math.abs(along))
  const parallel=Math.sign(along)*resistance
  v.u-=loss*side*sin+parallel*cos
  v.v-=loss*side*cos-parallel*sin
  v.rate=clamp(v.rate-side*arm*impulse/c.inertia,-2.31,2.31)
  // Circuit runoff remains driveable after a splice tears. Only the
  // mountain stage drops into the separate ravine simulation.
  if(!v.track.circuit&&breakaway&&Math.abs(v.offset)>half+1.06)leaveRoad(v,side)
}
