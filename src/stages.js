import {liaison} from './liaison.js'
import {isGravel,seams} from './surfaces.js'
import {surveyedRoad} from './surveyedRoad.js'
import {route as sighisoara} from './route/sighisoara.js'
import {route as vidraru} from './route/vidraru.js'
import {route as costila} from './route/costila.js'
import {route as poiana} from './route/poiana.js'
const rad = Math.PI / 180
const fields = ['x','y','z','slope','bank','heading','curvature']
export const clamp = (x, lo, hi) => Math.min(hi,Math.max(lo,x))
export const mix = (a,b,t) => a+(b-a)*t

// Each bend is defined by a lead-in, an arc length and an absolute exit bearing.
// The initial and final fifths ease steering in and out. An optional fourth
// value moves the apex within the arc. Positive values tighten the exit.
const data = [
  {
    id:'balea', name:'Transfăgărășan', sign:'Bâlea', region:'Bâlea • Făgăraș Mountains', width:7.6, surface:'asphalt',
    bearing: -8, grade: .066, startAltitude: 1740, waves: [[2.3,96,0],[.65,33,3],[.17,14,1]],
    recordsId:'balea-r5', splits:[1146,2470], gallery:[337,427], falls:2272,
    // Above the waterfall the road briefly levels out across a hanging
    // valley. A fast right over the lip leads straight into the braking zone.
    descent:[2414,2694,.056],
    bends:[
      [92,96,24],[34,81,-22],[137,76,-4],[38,83,151,.21],
      [71,57,168],[35,80,-13],[45,60,-34],[21,54,-14],
      [12,61,-44],[40,96,7,-.36],[86,84,-14],[121,90,-62,.42],
      [66,79,98],[41,76,-65],[117,80,87],[45,65,21],
      [14,60,-51],[16,57,-21],[10,56,-61,-.39],
      [136,134,-34],[78,83,-89,.46],[24,94,-21,-.4],
      [14,68,-81],[39,86,-48,-.4]
    ]
  },
  {
    id:'santa', name:'Păltiniș', region:'Munții Cindrel • Sibiu County', width:5.82, surface:'gravel',
    bridge:[1021,1039], recordsId:'santa-r5', splits:[1132,2070],
    bearing:4, grade:-.018, startAltitude: 1215, waves:[[3.9,95,.65],[1.35,40,0],[.38,17,1],[.065,6,0]],
    // A quick approach to the timber stacks. Keep the creek valley and
    // bridge straight. The second descent breaks into two linked esses.
    bends:[
      [72,74,-26],[13,69,6],[129,71,38],[11,79,-40,.39],
      [18,56,-9],[95,83,21],[70,72,-31],[27,58,8],
      [54,59,-52],[65,90,60],[16,58,18],[13,68,-9,-.35],
      [151,106,-35],[49,62,-60],[58,96,47,.35],[8,54,10,-.32],
      [117,88,-12],[84,83,21],[21,71,-23],[10,61,14],
      [157,79,54],[17,88,-34,.44],[12,68,6,-.49],[180,74,-11]
    ]
  },
  {
    id:'apuseni', recordsId:'apuseni-r5', splits:[1242,2560], name:'Apuseni', sign:'Mărișel', region:'Mărișel • Cluj County', width:7.1, surface:'asphalt',
    bearing:-15, grade:.009, startAltitude: 1249, waves:[[6,163,.9],[1.7,51,-1],[.38,20,1]],
    // The upper farms hide the entry to a fast ridge road. Late on the
    // stage a downhill braking zone folds back to follow the contour.
    descent:[2590,3190,.056],
    bends:[
      [124,99,14],[73,81,-36],[31,89,13],[97,65,-9],
      [47,73,55,.34],[12,74,-26,-.33],[17,66,8],[13,104,52],
      [60,76,-36],[137,109,20,-.43],[23,74,-8],[122,69,-54],
      [13,84,21,.43],[31,83,-14],[17,83,44],[25,73,-32,-.32],
      [125,97,11],[14,55,-16],[9,73,24],[127,90,35],
      [147,112,9],[41,66,41],[15,108,-48,.51],[18,82,-10,-.51],
      [94,65,21],[13,59,-5]
    ]
  },
  {
    id:'bicaz', recordsId:'bicaz-r1', name:'Cheile Bicazului', sign:'Bicaz',
    region:'Hășmaș • Eastern Carpathians', width:6.62, surface:'asphalt',
    bearing:-7,grade:-.031,startAltitude:926,waves:[[.57,87,.67],[.17,42,0],[.052,12,.54]],
    gallery:[331,399], tunnel:true, bridge:[1948,1969],
    // A portal cut into the spur above the three descending serpentines.
    // The river changes bank beneath the straight at the stone bridge.
    descent:[262,1075,.045],
    bends:[
      [91,71,-42],[46,83,27],[171,76,74],[31,93,-84],[83,86,80],
      [58,93,-67],[41,88,21],[70,56,-23],[21,75,53],[60,66,-16],
      [24,56,11],[37,48,-34],[53,72,48],[20,75,-12],[19,62,9],
      [69,57,-29],[10,56,16],[53,63,38],[25,61,-18],[11,47,5],
      [42,78,-57],[31,64,-6],[8,60,-34],[40,85,42],[19,64,-3],
      [38,54,23]
    ]
  },
  {
    id:'dobrogea', recordsId:'dobrogea-r1', name:'Dobrogea', sign:'Tulcea',
    region:'Tulcea • Raliul Deltei', width:6.08, surface:'gravel',
    bearing:9,grade:-.017,startAltitude:81,
    waves:[[8.4,297,.25],[2.25,69,.31],[.73,27,1.76],[.145,8.7,1.12]],
    // A warm-up along the plateau, then a late braking point at the
    // vineyard. The last two meadow straights cross the exposed ridge.
    bends:[
      [146,94,-27],[95,82,18],[45,78,59],[36,74,-8],[125,101,-35],
      [13,64,-5],[61,82,-34],[134,104,57],[58,65,21],[28,65,6],
      [44,68,31],[37,57,-6],[23,77,32],[114,72,-12],[98,90,-84],
      [75,103,7],[105,76,28],[119,87,-13],[45,63,19],[27,85,-24],
      [178,98,28],[31,58,8]
    ]
  },
  {
    id:'transalpina', recordsId:'transalpina-r1', name:'Transalpina', sign:'Rânca',
    region:'Rânca • Parâng Mountains', width:6.74, surface:'asphalt',
    bearing:21, grade:.068, startAltitude:1538,
    waves:[[5.8,153,1.05],[1.44,53,-.42],[.29,17,1.9],[.071,7.47,-.62]],
    // Drop into the cold air at the bottom of the hollow before turning
    // uphill. Two pairs of hairpins take different lines on the spur.
    descent:[371,820,.088],splits:[1102,2366],
    bends:[
      [98,83,-19],[28,73,30,-.32],[50,88,-35,.34],[14,60,-10],
      [116,74,47,.37],[11,77,-21,-.37],[22,54,10],[100,91,-63,.38],
      [76,88,84,-.16],[92,73,53],[51,98,-89,.18],[41,67,-32],
      [9,64,3,-.48],[112,96,59],[35,96,-16,.34],[19,65,21],
      [123,83,-51,-.37],[14,60,-77],[76,85,76,.12],[105,56,94],
      [46,101,-57,-.29],[14,78,11],[68,72,-31,.37],[141,96,42],
      [28,59,12],[18,87,-52,.32],[32,86,17,-.37],[69,69,-4]
    ]
  },
  {
    // The real streets, from the old oaks at Breite down to the town, up
    // through the citadel and out along the main street to the river. The
    // splits fall where the gravel ends and below the Tailors' Tower.
    id:'sighisoara', recordsId:'sighisoara-r1', name:'Sighișoara', sign:'Sighișoara',
    region:'Sighișoara • Mureș County', width:5.2, surface:'mixed', winter:true,
    startAltitude:sighisoara.altitude, splits:[1751,3036], survey:sighisoara
  },
  {
    // The real DN7C, up the side gorge below the dam, through two tunnels
    // onto the crest and out along the lake. The first split falls in the
    // climb after the hairpin, the second before the tunnel to the dam.
    id:'vidraru', recordsId:'vidraru-r1', name:'Vidraru', sign:'Vidraru',
    region:'Vidraru • Argeș County', width:6.3, surface:'asphalt',
    startAltitude:vidraru.altitude, splits:[1262,2486], survey:vidraru
  },
  // The hillclimbs. They are driven on their own, never in the full rally.
  {
    // The service road of the relay station on Coștila, from the cable car
    // past Babele and the Sphinx. The splits fall where it leaves the
    // plateau path and on the shelf above the second pair of hairpins.
    id:'costila', recordsId:'costila-r1', name:'Coștila', sign:'Vf. Coștila', hillclimb:true,
    region:'Babele • Bucegi Mountains', width:5, surface:'gravel',
    startAltitude:costila.altitude, splits:[1700,3440], survey:costila
  },
  {
    // The championship course on the DN1E, out of Brașov and up through the
    // forest. The splits fall below the Belvedere and before the last climb.
    id:'poiana', recordsId:'poiana-r1', name:'Drumul Poienii', sign:'Poiana Brașov', hillclimb:true,
    region:'Brașov • Postăvaru Mountains', width:6.9, surface:'asphalt',
    startAltitude:poiana.altitude, splits:[1640,3380], survey:poiana
  }
]
// Fixed locations make a clean line repeatable in both time trial and rally.
// Each patch describes the same ellipse to the tyre and the road renderer.
function damage(def,length) {
  const sections={
    costila:[[26,.7],[88,.83],[173,-1.1],[267,.93],[350,-.94],[414,.69],[509,-.71],[607,1.35],[727,-.76],[799,1.35],
      [873,1.12],[952,-.93],[1047,-1.23],[1142,1.53],[1244,-1.45],[1325,1.06],[1423,-1.17],[1495,.77],[1578,-1.13],[1652,-1.25],
      [1717,-.71],[1830,.71],[1911,-.82],[2027,1.44],[2109,-.8],[2178,.71],[2273,-.82],[2342,1.41],[2430,-1.33],[2506,1.48],
      [2610,-1.17],[2702,.67],[2775,-.77],[2885,.76],[2997,1.18],[3053,-1.21],[3151,1.51],[3231,.72],[3319,-.95],[3420,.89],
      [3530,.88],[3629,-1.59],[3736,.68],[3832,-1.42],[3911,.82],[4017,.69],[4133,-1.17],[4223,1.24],[4281,1.56],[4398,.7],
      [4507,.84],[4595,-1.37],[4687,.8],[4761,-.88]],
    poiana:[[29,2.21],[242,-2.05],[446,.69],[663,-1.79],[850,-.84],[959,-.67],[1102,-.83],[1269,1.62],[1442,-1.15],[1573,.74],
      [1784,-.77],[2006,1.52],[2181,-1.89],[2325,.94],[2519,-1.63],[2693,.79],[2844,-.77],[3071,.89],[3224,-.91],[3344,1.06],
      [3495,.68],[3645,-1.21],[3763,-1.83],[3971,-.73],[4123,.8],[4229,-1.35],[4437,.83],[4666,.7],[4886,-1.07]],
    vidraru:[[23,-.81],[96,1.64],[171,-1.92],[242,.77],[331,-.66],[402,1.88],[487,-1.41],[566,.92],[648,-2.07],[733,1.21],
      [829,-.74],[884,1.72],[1004,-1.18],[1087,.83],[1163,-1.97],[1249,1.46],[1337,-.69],[1418,2.04],[1487,-1.27],
      [1662,.88],[1744,-1.79],[1813,1.13],[2119,-1.52],[2187,.71],[2268,1.93],[2354,-.94],[2437,-1.81],[2531,1.08],
      [3042,-1.36],[3126,.84],[3208,1.97],[3297,-.72],[3384,-1.68],[3466,1.31],[3549,-.89],[3628,1.76],[3717,-1.98],
      [3803,.67],[3871,-1.14]],
    sighisoara:[[14,-.72],[27,.86],[41,-.83],[104,.71],[189,-1.37],[263,.92],[338,-.61],[427,1.21],[512,-1.04],[604,.77],[688,-.88],
      [779,1.33],[861,-.69],[934,.81],[1017,-1.16],[1063,.74],[1171,-.93],[1238,1.12],[1311,-.72],[1402,.86],
      [1487,-1.28],[1559,.67],[1631,-.79],[1702,1.04],[1841,-1.31],[2077,1.42],[2188,-.94],[2343,1.17],
      [3528,-1.36],[3617,1.52],[3714,-1.09]],
    transalpina:[[33,-.72],[123,.75],[226,-.95],[367,-2.36],[481,1.24],[620,-.67],[713,2.38],
      [902,-1.89],[1050,.61],[1147,1.86],[1283,-1.67],[1396,-.91],[1503,2.1],[1672,-.63],
      [1821,-1.25],[1914,.94],[2072,-2.23],[2212,.76],[2281,-.82],[2407,1.87],[2576,-1.5],
      [2682,.82],[2848,-2.24],[2967,1.31],[3114,-.78],[3289,2.31],[3419,-1.87],
      [3522,-.91],[3692,1.84],[3782,.79]],
    bicaz:[[31,.725],[77,-.82],[140,2.1],[279,.87],[321,-1.7],[432,-1.3],[510,.83],[617,-2.36],
      [726,1.73],[878,.81],[993,1.3],[1156,-1.81],[1305,.64],[1392,-1.21],[1574,1.98],
      [1718,-.52],[1837,.61],[2015,-1.13],[2117,1.85],[2262,1.74],[2414,-2.63],
      [2487,-1.28],[2571,.52],[2729,1.17],[2864,-.86],[2952,1.07]],
    dobrogea:[[29,-.71],[48,.92],[79,-1.64],[213,.6],[308,-1.35],[470,1.46],[572,-.73],[678,-1.11],
      [733,1.07],[809,-2.06],[934,.59],[1033,-1.22],[1167,.74],[1273,1.89],[1361,-.82],
      [1514,1.03],[1579,-.74],[1729,-1.84],[1864,-1.98],[1928,.97],[2086,-.52],[2174,1.78],
      [2266,-1.11],[2315,.66],[2397,-2.34],[2466,1.18],[2524,-.67],[2687,-1.16],[2854,.9],
      [2987,-1.28],[3105,1.67],[3224,-.68],[3379,.56],[3412,-.77]],
    balea:[[32,.73],[118,-1.92],[241,.3],[355,-.9],[572,1.98],[654,-1.53],[802,-.63],[1138,2.38],[1270,.94],[1395,-.4],[1521,2.69],[1723,-1.37],[1849,.88],[2152,-.68],[2379,1.7],[2492,-1.15],
      [2634,1.93],[2672,-.81],[2782,2.1],[2913,1.24],[3043,-.74],[3114,-2.16],[3220,1.38]],
    santa:[[19,-.71],[48,.8],[109,-1],[218,1.72],[273,-.46],[329,1.1],[489,-1.72],[567,.56],[611,1.7],[712,-.84],[801,1.18],[848,-1.69],[950,-.37],[1018,.76],[1142,-.81],[1173,2.08],[1327,1.55],[1435,-1.91],[1515,.75],[1554,-1.04],[1613,1.27],[1738,-.52],[1838,1.08],[1987,-1.31],[2126,-.76],[2221,1.97],[2303,.78],[2356,-2],
      [2417,1.31],[2493,-.68],[2534,1.66],[2636,-1.84],[2701,.44],[2745,-.87],[2850,1.25],
      [2952,-1.36],[3015,.76],[3084,-1.21],[3197,.56],[3266,-1.47]],
    apuseni:[[26,.71],[64,2.34],[129,-.7],[248,-1.87],[345,1.45],[523,-2.16],[613,-.73],[729,.85],[760,-1.91],[894,.49],[935,-1.47],[1079,.73],[1207,-2.34],[1296,1.84],[1321,-.77],[1438,.47],[1638,-.61],[1732,.18],[1882,-1.04],[1939,2.17],[2109,.7],[2258,-.41],[2379,1.17],[2593,-.88],[2630,1.23],
      [2759,-2.48],[2850,.72],[2914,1.97],[3071,-.38],[3174,2.2],[3279,-1.4],[3324,.77],
      [3481,-.93],[3587,2.02]]
  }
  const patches=[]
  let state=length
  const next=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  for(const [s,d] of sections[def.id]){
    const gravel=isGravel(def,s)
    patches.push({s,d,a:.29+next()*.29,b:.36+next()*(gravel?.52:.32),depth:.046+next()*(gravel?.055:.035)})
    if(next()<.49)patches.push({s:s+1.6+next()*2.2,d:d*(.38+next()*.61),a:.21+.15*next(),b:.25+.2*next(),depth:.025+.03*next()})
  }
  return patches
}
function compile(def,index) {
  let s=0, angle=def.bearing
  const notes=def.bends.map(([lead,len,exit,apex=0])=>{
    const delta=exit-angle
    // At 20% and 80% of the arc, steering has reached its plateau and
    // the integrated bearing fraction is 1/8 or 7/8. Rate the tight end.
    const radius=.8*len/(Math.abs(delta*rad)*(1+.75*Math.abs(apex)))
    s+=lead
    const modifier=apex>.25?'Tightens':apex<-.25?'Opens':''
    const n={s, len, apex, modifier, start:angle*rad, delta:delta*rad, radius,
      dir:delta>0?'right':'left',hairpin:Math.abs(delta)>=125,
      severity:radius<33?1:radius<43?2:radius<55?3:radius<78?4:radius<120?5:6}
    s+=len; angle=exit
    return n
  })
  const length=s+108
  // Rounded vertical transitions keep the suspension settled as the
  // road steepens above the gorge and flattens at the valley floor.
  const ramp=(d,a)=>.5*(d-a+Math.hypot(d-a,46))
  const extra=def.descent?((a,b,k)=>d=>k*(ramp(d,b)-ramp(d,a)-ramp(0,b)+ramp(0,a)))(...def.descent):()=>0
  const height=d=>def.grade*d+extra(d)+def.waves.reduce((a,[h,w,p])=>a+h*(Math.sin(p+d/w)-Math.sin(p)),0)
  const points=[]
  let x=0,z=0,turn=0
  for(let i=0;i<=length;i++){
    while(turn<notes.length-1 && i>=notes[turn].s+notes[turn].len)turn++
    const n=notes[turn], t=clamp((i-n.s)/n.len,0,1)
    const frac=(t<.2?2.5*t*t:t>.8?.8-2.5*(1-t)**2:t-.1)/.8
    // Warp the integrated turn, preserving the entry and exit bearings.
    // Use its derivative for banking, tyre contact and navigation.
    const heading=n.start+(frac+n.apex*frac*(frac-1))*n.delta
    const curvature=Math.min(1,t*5,(1-t)*5)*n.delta/(.8*n.len)*(1+n.apex*(2*frac-1))
    if(i>0){
      const h=(heading+points[i-1].heading)*.5
      x+=Math.sin(h); z-=Math.cos(h)
    }
    const slope=(height(i+.5)-height(i-.5))
    points.push({x,y:height(i),z,s:i,heading,slope,bank:-curvature*1.35,curvature})
  }
  const entry=liaison(def.id,points[0],-1),exit=liaison(def.id,points[length],1)
  const elevation=Math.round(height(length))
  return {...def,joints:def.bridge,number:index+1,length,points,notes,sample:sampler(points,entry,exit),elevation,potholes:damage(def,length),splits:def.splits??[Math.round(length*.33), Math.round(length*.68)]}
}
function sampler(points,entry,exit){
  const length=points.length-1
  return function sample(d) {
    const line=d<0?entry:d>length?exit:points
    const distance=d<0?-d:d>length?d-length:d
    const i=Math.min(Math.floor(distance),line.length-2)
    const a=line[i], b=line[i+1], p={s:d}
    for(const k of fields)p[k]=mix(a[k],b[k],distance-i)
    return p
  }
}
function compileSurvey({survey,...def},index){
  const {points,entry,exit,notes,room,length}=surveyedRoad(survey)
  const {sections,passages,tunnels,bridges,dam}=survey
  const track={...def,number:index+1,length,points,notes,sample:sampler(points,entry,exit),room,
    sections,seams:sections&&seams(sections),passages,tunnels,elevation:Math.round(points[length].y)}
  // The crest of the dam and the small bridges carry the road clear of the ground.
  // Kerbs and parapets go on over solid rock at both ends of the crest.
  if(dam)Object.assign(track,{dam,spans:[...bridges,dam],decks:[...bridges,{from:dam.crest[0],to:dam.crest[1]}],
    joints:[...bridges,dam].flatMap(b=>[b.from,b.to])})
  track.potholes=damage(track,length)
  return track
}
// The rally and the hillclimbs are numbered separately.
export const stages=data.map((def,i)=>{
  const index=data.slice(0,i).filter(d=>!d.hillclimb===!def.hillclimb).length
  return def.survey?compileSurvey(def,index):compile(def,index)
})
export const rallyStages=stages.filter(t=>!t.hillclimb)
export function stagePoint(track,s,offset=0,lift=0){
  const p=track.sample(s)
  p.x+=Math.cos(p.heading)*offset
  p.z+=Math.sin(p.heading)*offset
  p.y+=offset*p.bank+lift
  return p
}
export function nextNote(track,s){
  const index=track.notes.findIndex(n=>s<n.s+n.len*.76)
  return index<0?track.notes.length:index
}
export function paceNotes(track,s,v){
  const i=nextNote(track,s)
  if(track.circuit&&i===track.notes.length&&track.notes.length){
    // At the rear of the grid the first corner is just beyond the seam.
    const first=track.notes[0]
    return first.s+track.length-s>Math.max(108,v*6.2)?[]:[{...first,s:first.s+track.length}]
  }
  if(i===track.notes.length) return []
  const a=track.notes[i], b=track.notes[i+1]
  if(a.s-s>Math.max(108,v*6.2))return []
  // Call a linked corner while there is still time to choose a line
  // through the first, especially when the second needs heavy braking.
  if(!b||b.s-(a.s+a.len)>=44)return [a]
  const lead=b.severity<=2?Math.max(123,v*7.4):Math.max(99,v*6.1)
  return b.s-s<lead?[a,b]:[a]
}
