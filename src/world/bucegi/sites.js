import {ringDistance} from '../climb/ground.js'
import {smooth} from '../core.js'

// What stands beside the Coștila road, where the map has it (OpenStreetMap),
// in the frame of the stage: x east, z south, metres. Heights are metres above
// the start, from the height survey.
const near=([x,z])=>[x-480,z-40]
export const relayAt={x:566.1,z:-2305}
const yard=([x,z])=>[x+relayAt.x,z+relayAt.z]

// Each rock is modelled in its own frame, as the usual photograph shows it: u to
// the right, up from its ledge, t towards the viewer. y is the height of the
// ledge. "turn" is the direction of u, clockwise from north.
function rock(x,z,y,turn,middle){
  const a=turn*Math.PI/180,sx=Math.sin(a),sz=-Math.cos(a)
  return {x,z,y,turn,middle,right:[sx,sz],viewer:[-sz,sx],
    place:(u,t)=>[x+(u-middle)*sx-t*sz,z+(u-middle)*sz+t*sx]}
}
// Seen from the west, with the chalet to the right.
export const babele=rock(-480,-40,27.6,180,.4)
// The face looks north-west. It is a profile to the left from the south-west,
// where the road goes by.
export const sphinx=rock(-587,-230,43.9,135,5)

export const chalet={
  stone:[[13,-1],[29,-5],[39,38],[18,43],[15,28],[19,27],[16,13]].map(near),
  shed:[[61,0],[65,4],[69,7],[64,13],[59,9],[61,8],[57,5]].map(near),
  annex:[[102,129],[105,141],[96,144],[92,131]].map(near)
}
export const cableStation={
  ring:[[105,205],[123,203],[124,215],[128,214],[129,228],[118,230],[110,231],[91,238],[88,226],[106,217]].map(near),
  // The two ropeways leave from here, to Peștera in the west and to Bușteni
  // in the east.
  west:[[115,223],[-73,288],[-488,431]].map(near),
  east:[[115,223],[632,163],[4197,-250]].map(near)
}
export const guidepost={x:-464,z:13}
export const rescue={hut:{x:-572.1,z:-788.3},store:{x:-572.1,z:-760.5}}

// The tower stands on the edge of the summit. A wall holds its yard towards
// the road: "face" metres from the middle, along the wall from "from" to "to".
// The survey sees the roofs here, so the yard lies lower than it says.
const wallAt=262*Math.PI/180
export const terrace={face:20.4,from:-14,to:10,out:[Math.sin(wallAt),-Math.cos(wallAt)],along:[Math.cos(wallAt)*-1,Math.sin(wallAt)*-1]}
export const onTerrace=(d,t)=>[relayAt.x+terrace.out[0]*d+terrace.along[0]*t,relayAt.z+terrace.out[1]*d+terrace.along[1]*t]
export const relay={
  ...relayAt,radius:17,height:84,top:317.2,
  hall:[[31.7,-21.6],[36,-7.3],[24,-3.7],[19.7,-18]].map(yard),
  // Moved 4 m to the north-east: the map draws it into the edge of its road.
  works:[[27.9,43],[30.1,55.6],[50.9,52],[48.7,39.4]].map(yard),
  fence:[[-49.2,-27],[-29.3,20.1],[-20.3,25.5],[1,43.9],[12.3,53.6],[25.1,65.1],[30.6,68.2],[47.1,66.6],[60.9,64.7],[67.2,63.6],
    [65.1,50.6],[60.5,29.3],[51.9,4.8],[45,-14],[40.8,-23.9],[35.6,-30.6],[31.6,-35],[24.9,-54.2],[18.2,-70.8],[-30.4,-54],[-32.5,-51.1],[-38.7,-30.8],[-44.6,-28.9]].map(yard)
}
// The monument on Caraiman, 39.3 m with its base, at 2,291 m above the sea.
export const cross={x:1540,z:-1094,height:39.3,ground:122}

const centre=ring=>ring.reduce(([a,b],[x,z])=>[a+x/ring.length,b+z/ring.length],[0,0])
export const middle=centre
// Level ground under the buildings.
export const pads=[
  {...relayAt,r:18.4,y:relay.top,soft:13,sheer:(x,z)=>{
    const u=x-relayAt.x,v=z-relayAt.z,t=u*terrace.along[0]+v*terrace.along[1],d=u*terrace.out[0]+v*terrace.out[1]
    if(d<0)return 13
    return 1+12*smooth(0,7,Math.max(terrace.from-t,t-terrace.to))
  }},
  {ring:[onTerrace(6,terrace.from),onTerrace(terrace.face-1,terrace.from),onTerrace(terrace.face-1,terrace.to),onTerrace(6,terrace.to)],y:relay.top,soft:.8},
  {ring:relay.hall,y:319.6,soft:5},
  {ring:relay.works,y:313.6,soft:5},
  {ring:chalet.shed,y:30.6,soft:3},
  {ring:chalet.annex,y:13.4,soft:4},
  // Its western hall stands out over the slope.
  {ring:cableStation.ring.slice(0,7).concat([[-374,177]]),y:.4,soft:4},
  {...rescue.hut,r:6,y:90.3,soft:4},
  {...rescue.store,r:4,y:88.2,soft:3}
]
// Ground that thousands of feet have worn bare, [x, z, radius, how bare].
export const worn=[
  [babele.x,babele.z,21,1],[babele.x+17,babele.z+14,18,.9],[sphinx.x-6,sphinx.z+8,22,1],[sphinx.x+12,sphinx.z+22,17,.75],
  [-452,-18,30,.8],[-420,-30,20,.8],[-372,178,34,.9],[-385,96,17,.7],[-572,-776,24,.7],
  [relayAt.x+4,relayAt.z+4,31,1],[relayAt.x+30,relayAt.z+50,30,.9],[-464,13,9,.8]
]
const buildings=[chalet.stone,chalet.shed,chalet.annex,cableStation.ring,relay.hall,relay.works]
// Grass, stones and poles keep off the buildings and the rocks.
export function kept(x,z,h=0){
  if(Math.hypot(x-relayAt.x,z-relayAt.z)<relay.radius+1.2)return true
  if(Math.hypot(x-babele.x,z-babele.z)<8.5||Math.hypot(x-sphinx.x,z-sphinx.z)<9.5)return true
  if(Math.hypot(x-rescue.hut.x,z-rescue.hut.z)<6.5||Math.hypot(x-rescue.store.x,z-rescue.store.z)<4.5)return true
  return buildings.some(ring=>Math.abs(x-ring[0][0])<70&&Math.abs(z-ring[0][1])<70&&ringDistance(ring,x,z)<1+(h>1.2?1.5:0))
}
// Squares of ground that need a finer mesh than their distance gives them.
export const fine=[[relayAt.x,relayAt.z,27],[sphinx.x,sphinx.z,15],[babele.x,babele.z,13],[-453,-21,30],[-372,178,28],[-572,-775,22]]
