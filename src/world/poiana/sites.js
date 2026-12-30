import {clamp,mix,noise,smooth} from '../core.js'
import {ringDistance} from '../climb/ground.js'

// What stands beside Drumul Poienii, where the map has it (OpenStreetMap), in
// the frame of the stage: x east, z south, metres. Heights are metres above
// the start, which lies 597 m above the sea.

// The White Tower, 1494. Half round towards the hill and the road, open once
// towards the town behind a flat wall. "out" points from there to the town.
export const whiteTower={
  ring:[[1107.5,-1172],[1104.8,-1174.2],[1103.9,-1178.2],[1104.7,-1183.1],[1107.7,-1186],[1111.8,-1186.9],[1114.9,-1186.4],[1117.2,-1184.8]],
  flat:[[1117.2,-1184.8],[1107.5,-1172]],middle:[1110.6,-1180.4],out:[.797,.604],
  hill:36.6,town:31.9,top:51.2
}
// The Black Tower on its rock: a square of rubble with a glass roof.
export const blackTower={
  ring:[[1043.5,-1000.4],[1048.5,-1004.5],[1045.1,-1009.1],[1040,-1005.2]],middle:[1044.3,-1004.8],
  floor:11.4,height:11,roof:2.2
}
// Three lay-bys on the outside of the road look down on the city.
export const belvederes=[
  {s:4018,from:4004,to:4034},{s:4112,from:4098,to:4126},{s:4296,from:4280,to:4312}
]
// A paved strip beside the road, narrowing at both ends, up to a stone wall.
export const terrace={ends:6,deep:4.3,width:(s,{from,to})=>1.1+(4.3-1.1)*smooth(from-6,from,s)*(1-smooth(to,to+6,s))}
// How thickly the beech leaves lie on and beside the road, 0 to about 1.6.
export const leafCover=s=>{
  const wooded=smooth(420,900,s)*.55+.45*smooth(2300,3200,s)
  return {wooded,thick:(.35+.65*wooded)*(.35+1.3*noise(s*.055,3.7))}
}
// Low stone walls elsewhere on the edge: [from, to, side].
export const walls=[[506,660,-1],[724,776,-1],[812,838,-1],[4804,4848,-1]]
// Crucea de la Chetriș above the first bend of the Belvedere, and the shrine
// of the Junii Roșiori on the meadow.
export const cross={x:-585.5,z:-484.5,turn:-.12}
export const shrine={x:-621,z:-186.7,turn:-1.7}
export const carPark={
  ring:[[1080,-1190],[1084,-1199],[1098,-1191.5],[1099.6,-1178],[1095.5,-1168],[1087,-1171]],y:37.3,
  fence:[[1086.5,-1169.5],[1096,-1166.6],[1101,-1177.6],[1099.4,-1192.4],[1088.2,-1198.5]],lamps:[[1097.6,-1169.6],[1098.4,-1190]]
}
// The bells hang in the one finished tower, at the south-west corner.
export const blackChurch={x:1251.7,z:-979.7,bell:{x:1208,z:-984,up:38}}
// The town inside the medieval walls: along the foot of the Black Tower's hill
// on one side and of Tâmpa on the other.
export const walled=[[1066,-968],[1110,-1050],[1168,-1128],[1194,-1198],[1201,-1290],[1330,-1420],[1560,-1440],[1900,-1330],[1986,-1112],
  [1886,-1051],[1696,-927],[1592,-845],[1472,-733],[1377,-626],[1304,-543],[1200,-660],[1110,-800]]
// The middle of the old town, for its noise.
export const oldTown={x:1420,z:-1150}
export const councilHouse={x:1294.4,z:-1123.3}
export const saintNicholas={x:728.6,z:-381.8}
export const tampa={
  summit:[1609.4,-213.8],
  station:[[1914.2,-374.3],[1921.7,-364.9],[1926.2,-368.5],[1930.3,-371.8],[1922.8,-381.2],[1918.7,-377.9]],
  valley:[[1625,-751],[1637,-739]],lower:[1631,-745],upper:[1921,-373],mast:[1938,-373],second:[2075,-521],
  // The name of the city stands on the slope below the summit.
  // Measured in a photograph: 42 m wide, letters 12 m high.
  sign:{from:[1656,-284],to:[1622,-265.5],foot:[297.5,302.5],high:12}
}
// The pale rock beside the letters, as a line with a width.
export const crag={a:[1612,-262],b:[1566,-212],wide:15}
const along=(x,z,[ax,az],[bx,bz])=>{
  const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz))
  return {t,d:Math.hypot(x-ax-dx*t,z-az-dz*t)}
}
// Where the forest of Tâmpa is cut: the strip under the cables, the rock, and
// the slope in front of the letters. "top" is the height a tree reaches.
export function clearedOnTampa(x,z,top){
  if(x<1540||z<-790||z>-180)return false
  const {sign}=tampa,cable=along(x,z,tampa.lower,tampa.upper)
  if(cable.d<7.5||along(x,z,crag.a,crag.b).d<crag.wide)return true
  if(Math.hypot(x-tampa.mast[0],z-tampa.mast[1])<13||Math.hypot(x-1922,z+373)<12)return true
  const q=along(x,z,sign.from,sign.to)
  if(q.d<5)return true
  // Trees below the letters may not hide them from the town.
  const [ax,az]=sign.from,[bx,bz]=sign.to,l=Math.hypot(bx-ax,bz-az),out=(z-az)*(bx-ax)/l-(x-ax)*(bz-az)/l
  return out>0&&out<140&&q.d<out+9&&top>mix(sign.foot[0],sign.foot[1],q.t)-.27*out+2
}
// Outlines that have a model of their own.
export const wallTowers=[314376454,271103805,271103807,1081152259,1081152260,1081152261]
export const byHand=new Set([39201232,...wallTowers,560348172,270789259,866090450,287371398,272882595,1552524394,243966777,854939274,243966776])

const fall=(x,z)=>{
  const [a,b]=whiteTower.flat[1],t=(x-a)*whiteTower.out[0]+(z-b)*whiteTower.out[1]
  return mix(whiteTower.town,whiteTower.hill,clamp(-t/9))
}
export const pads=[
  // The car park between the road and the White Tower.
  {ring:[[1078,-1190],[1083,-1201],[1099,-1192],[1101,-1177],[1096,-1166],[1086,-1170]],y:37.3,soft:5},
  {ring:whiteTower.ring.map(([x,z])=>{const u=x-whiteTower.middle[0],v=z-whiteTower.middle[1],l=Math.hypot(u,v);return [x+u/l*1.6,z+v/l*1.6]}),y:fall,soft:12},
  {x:blackTower.middle[0],z:blackTower.middle[1],r:4.2,y:blackTower.floor,soft:9},
  {ring:tampa.station,y:327.2,soft:9}
]
// The survey measures treetops, which fills the slope below the lay-bys. Cut it
// back, so that the land drops away from the edge of the road as it does there.
export function crest(s,side,d){
  if(side>0||s<3930||s>4375)return Infinity
  const open=smooth(3950,3985,s)*(1-smooth(4322,4360,s))
  return 14*(1-open)-.12-mix(.2,.29,smooth(4030,4060,s))*Math.max(0,d-7.6)+40*smooth(62,98,d)
}
// Paved places beside the road, as outlines for the plan of the town. Nothing
// grows on them.
export function pavings(track){
  const half=track.width/2,outline=ring=>{
    const x=ring.reduce((s,p)=>s+p[0],0)/ring.length,z=ring.reduce((s,p)=>s+p[1],0)/ring.length
    return {ring,x,z,r:Math.max(...ring.map(p=>Math.hypot(p[0]-x,p[1]-z))),zone:2}
  }
  const off=(s,d)=>{const p=track.sample(s);return [p.x+Math.cos(p.heading)*d,p.z+Math.sin(p.heading)*d]}
  const strips=belvederes.flatMap(({from,to})=>{
    // Short pieces follow the bend.
    const n=Math.ceil((to-from+6)/9),l=(to-from+6)/n
    return Array.from({length:n},(_,i)=>{const a=from-3+i*l,b=a+l;return outline([off(a,-half-.4),off(b,-half-.4),off(b,-half-terrace.deep),off(a,-half-terrace.deep)])})
  })
  return [...strips,outline(carPark.ring),...[cross,shrine].map(({x,z})=>outline([[x-1,z-1],[x+1,z-1],[x+1,z+1],[x-1,z+1]]))]
}
// Squares of ground that need a finer mesh than their distance gives them.
export const fine=[[-590,-459,24],[-581,-365,22],[-584,-188,24],[1108,-1180,20],[1044,-1004,15],[1088,-1184,14]]

// --- What has to stay in view -------------------------------------------
// From a stretch of road the driver sees a landmark. A tree in between may
// only be as tall as the line from the eye to the foot of what is shown.
export function sightLines(track){
  const list=[]
  const see=(from,to,step,target,foot,half,near=0)=>{
    for(let s=from;s<=to;s+=step){
      const p=track.sample(s)
      list.push({x:p.x,z:p.z,y:p.y+1.25,tx:target[0],tz:target[1],ty:foot,half,near})
    }
  }
  see(690,800,10,whiteTower.middle,38.5,8)
  see(850,905,14,whiteTower.middle,42,8)
  see(985,1062,8,blackTower.middle,13,6)
  // From the lay-bys the whole basin lies open: Schei, the old town, Tâmpa.
  for(const b of belvederes)for(let s=b.from-6;s<=b.to+4;s+=7)
    for(const [x,z,y] of [[420,60,40],[560,-200,20],[700,-420,10],[900,-560,8],[1090,-760,6],[1290,-900,4],[1609,-214,235],[1300,-420,40],[1000,40,60]])see(s,s,1,[x,z],y,62)
  // Above the hairpins the road opens to the Black Church and the council house.
  for(let s=1000;s<=1070;s+=10)for(const p of [[1252,-980],[1294,-1123],[1180,-1050]])see(s,s,1,p,8,34)
  return list.map(q=>{
    const dx=q.tx-q.x,dz=q.tz-q.z,l=Math.hypot(dx,dz)
    return {...q,l,ux:dx/l,uz:dz/l}
  })
}
export function hides(list,x,z,top,wide=0){
  for(const q of list){
    const dx=x-q.x,dz=z-q.z,t=dx*q.ux+dz*q.uz
    if(t<q.near||t>q.l)continue
    const across=Math.abs(dx*q.uz-dz*q.ux)
    // The view opens from the width of a window to that of the landmark.
    if(across-wide>mix(3,q.half,t/q.l))continue
    if(top>mix(q.y,q.ty,t/q.l))return true
  }
  return false
}
export const nearTower=(x,z,h)=>ringDistance(whiteTower.ring,x,z)<1.2+(h>1.2?2.4:0)||Math.hypot(x-blackTower.middle[0],z-blackTower.middle[1])<4.6+(h>1.2?1.5:0)
