import {random} from './noise.js'

// The gathering points are set by hand. Negative station numbers count
// back from the flying finish. Find actual places for shoes and an open
// running lane at each one after the trees, houses and fences are built.
export const laybys=[
  [167,1,3],[544,1,5],[808,-1,3],[1414,1,3],[1812,-1,4],[2191,1,4],[2440,1,3],
  [2602,1,4,'ivory'],[2880,1,5,'double'],[3111,1,4]
]
export const passBays=[
  [88,-1,3],[280,1,4],[551,-1,3],[815,-1,3],[1107,-1,5],[1335,1,3],[1467,-1,4],
  [1746,-1,3],[1882,1,3],[2203,-1,4],[2363,-1,3],[2660,1,5],
  [2825,-1,4],[3027,1,3],[3369,1,4],[3692,-1,3],[3855,1,4]
]
// Small pull-offs cut into the slope of the gorge below the dam.
export const gorgeBays=[
  [186,-1,4],[466,-1,4],[1204,-1,5],[1470,-1,4],[1722,-1,4],[2196,-1,5],[2432,-1,4]
]
const lookouts={
  transalpina:passBays,
  vidraru:[...gorgeBays,[700,-1,4],[758,-1,5],[896,-1,4],[1066,-1,5],[3046,-1,4],[3112,-1,3],
    [3142,1,4],[3373,1,4],[3408,1,5],[-62,1,4]],
  brasov:[[-20,-1,5],[-8,-1,4],[12,1,6],[24,-1,5],[69,-1,4],[164,-1,5],
    [267,1,4],[384,1,5],[491,-1,4],[562,-1,5],[676,1,3],[792,-1,6],[946,1,4],[1018,-1,4]],
  berca:[[-26,-1,4],[-13,1,4],[9,-1,5],[28,1,6],[68,1,3],[131,1,5],
    [227,-1,5],[344,1,4],[423,1,3],[479,-1,6],[576,-1,4],[744,1,6],[841,-1,4],[964,-1,3]],
  balea:laybys.map(([s,side,count])=>[s,side,count]),
  santa:[[61,1,3],[218,-1,2],[403,-1,3],[678,-1,4],[963,-1,3],[1102,1,4],
    [1330,-1,3],[1570,-1,2],[1789,1,4],[2006,-1,3],[2288,1,4],
    [2583,-1,3],[2669,-1,4],[2875,1,4],[3053,1,4],[-109,-1,3]],
  bicaz:[[129,1,4],[252,-1,3],[561,1,4],[704,1,3],[828,-1,5],[910,1,3],[1117,-1,4],
    [1323,-1,5],[1571,-1,3],[2007,1,4],[2610,1,3],[2896,1,4]],
  dobrogea:[[63,-1,4],[223,1,3],[460,-1,2],[591,-1,5],[926,1,5],[1148,1,2],[1336,-1,3],
    [1501,1,4],[1664,-1,3],[1887,1,4],[2219,1,4],[2372,-1,5],[2746,-1,3],[3221,1,4],[-109,-1,3]],
  apuseni:[[39,1,3],[148,-1,4],[229,1,3],[445,1,4],[574,-1,4],[765,1,5],
    [1134,-1,3],[1283,1,3],[1473,-1,4],[1794,1,5],[1922,-1,2],[2139,1,4],
    [2402,-1,4],[2689,-1,3],[2893,1,4],[3015,1,3],[3169,1,4],[3307,-1,5],[-117,1,3]],
  sighisoara:[[58,1,3],[263,-1,3],[512,1,4],[873,-1,3],[1071,1,5],[1141,-1,3],[1386,1,3],[1614,-1,4],
    [1784,-1,5],[1938,-1,5],[2204,1,3],[2316,1,4],[2412,-1,4],[2698,1,3],[2904,-1,3],[3022,1,4],
    [3182,1,6],[3214,-1,5],[3392,-1,4],[3447,1,6],[3552,1,5],[3631,-1,4],[3689,1,5],[3736,-1,6],[-24,1,3]],
  // Hikers at the rocks and the chalet, and the few who climbed to the hairpins.
  costila:[[41,1,4],[232,-1,5],[291,1,4],[356,-1,3],[471,-1,5],[551,1,6],[616,-1,3],[1019,-1,5],[1141,1,4],[1271,-1,5],
    [1391,1,4],[1742,1,3],[2068,-1,3],[2566,-1,5],[2731,1,4],[3307,-1,5],[3716,1,3],[4266,1,4],[4553,-1,5],[4627,1,4],[4764,-1,5],[-62,1,4]],
  // Townspeople at the first bends and the hairpin, walkers up in the forest.
  poiana:[[44,-1,5],[128,1,4],[212,-1,5],[372,1,4],[640,1,3],[868,-1,5],[1010,1,6],[1062,1,5],[1172,1,4],[1384,1,3],[1548,-1,4],
    [1724,-1,3],[1922,1,5],[2230,-1,4],[2452,1,4],[2664,-1,3],[2836,1,4],[3246,1,6],[3288,-1,4],[3560,1,3],[3672,-1,5],[4066,-1,5],
    [4170,-1,4],[4390,1,4],[4604,-1,4],[4668,1,6],[4742,-1,3],[4826,1,5],[-58,1,4]]
}

const gap=.655
const width=25,depth=12
const sq=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2
const linked=[-1,1,width,-width,width-1,width+1,-width-1,-width+1]

function occupied(course,x,z,y,pad=.47){
  const obstacles=course.near(x,z)
  if(!obstacles)return false
  for(const o of obstacles){
    if(o.y+o.h<y+.076||o.y>y+1.79)continue
    const dx=x-o.x,dz=z-o.z
    if(o.radius){
      if(dx*dx+dz*dz<(o.radius+pad)**2)return true
    }else if(Math.abs(dx*o.co+dz*o.si)<o.a+pad&&Math.abs(dz*o.co-dx*o.si)<o.b+pad)return true
  }
  return false
}

// Is anything solid in the way of someone at a who looks at b?
function hidden(course,a,b){
  for(const k of [0,.5,1])for(const o of course.near(a.x+(b.x-a.x)*k,a.z+(b.z-a.z)*k)||[]){
    if(o.radius)continue
    const x=a.x-o.x,z=a.z-o.z,dx=b.x-a.x,dz=b.z-a.z
    let from=0,to=1
    for(const [p,d,half] of [[x*o.co+z*o.si,dx*o.co+dz*o.si,o.a],[z*o.co-x*o.si,dz*o.co-dx*o.si,o.b]]){
      if(Math.abs(d)<1e-9){if(Math.abs(p)>half)to=-1;continue}
      const q=(-half-p)/d,r=(half-p)/d
      from=Math.max(from,Math.min(q,r));to=Math.min(to,Math.max(q,r))
    }
    if(to>from&&o.y+o.h>a.y+(b.y-a.y)*(b.y<a.y?to:from))return true
  }
  return false
}

function terraces(track,course,s,side){
  const ground=course.ground,places=new Array(width*depth)
  const half=track.width*.5
  for(let i=0;i<width;i++){
    const u=(i-12)*gap
    const p=track.sample(s+u),co=Math.cos(p.heading),si=Math.sin(p.heading)
    for(let j=0;j<depth;j++){
      const lateral=half+2.285+j*gap
      // Keep well away from the pole on the inside of a tight radius.
      if(1-side*p.curvature*lateral<.62)continue
      const x=p.x+side*co*lateral,z=p.z+side*si*lateral
      const y=ground(x,z)
      if(!Number.isFinite(y)||y<p.y-1.6||y>p.y+5||occupied(course,x,z,y)||course.indoors?.(x,z))continue
      const sx=(ground(x+.216,z)-ground(x-.216,z))/.432
      const sz=(ground(x,z+.216)-ground(x,z-.216))/.432
      const slope=Math.hypot(sx,sz)
      if(slope>.68)continue
      const n=i+width*j
      places[n]={i,j,n,x,y,z,slope,sx,sz,links:[]}
      // In a town a yard wall may stand between the place and the road. Show
      // people down to their belts.
      if(course.indoors&&j<=4)places[n].blind=hidden(course,{x,y:y+1.1,z},{x:p.x,y:p.y+1.05,z:p.z})
    }
  }
  for(const a of places){
    if(!a)continue
    for(const dir of linked){
      const b=places[a.n+dir]
      if(!b||Math.abs(b.i-a.i)>1||Math.abs(b.y-a.y)>.414)continue
      const d2=sq(a,b)
      if(d2>1.55||Math.abs(a.y-b.y)>.61*Math.sqrt(d2))continue
      const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5,y=(a.y+b.y)*.5
      if(Math.abs(ground(x,z)-y)>.179||occupied(course,x,z,y,.345))continue
      a.links.push(b.n)
    }
  }
  return places
}

// Insist on a connected refuge. Never put someone on a little island
// between a fence and a boulder because it happens to be flat there.
function openLane(nodes,start){
  if(start.room!==undefined)return start.room
  let axis=0
  const queue=[start],seen=new Set([start.n]),depths=[0]
  for(let k=0;k<queue.length;k++){
    const a=queue[k]
    const x=a.x-start.x,z=a.z-start.z
    if(x*x+z*z>4.67**2){
      for(let j=0;j<12;j++)if(Math.abs(x*Math.cos(j*Math.PI/12)+z*Math.sin(j*Math.PI/12))>4.67)axis|=1<<j
      if(axis===4095)return start.room=true
    }
    if(depths[k]>=10)continue
    for(const n of a.links){
      if(seen.has(n))continue
      seen.add(n)
      queue.push(nodes[n]);depths.push(depths[k]+1)
    }
  }
  return start.room=false
}
function stand(track,course,s,side,count,seed,desk){
  const nodes=terraces(track,course,s,side),rand=random(seed)
  const homes=[]
  const available=nodes.filter(a=>a&&a.j<=4&&!a.blind&&a.slope<.51&&a.links.length>=3&&Math.abs(a.i-12)<10)
  const p=track.sample(s)
  for(let k=0;k<count;k++){
    const i=12+(k-(count-1)*.5)*1.76,j=rand()*1.97
    let best=Infinity,home
    for(const a of available){
      const score=(a.i-i)**2+(a.j-j)**2*1.7+a.slope*3.25+rand()*.78
      if(score>=best||homes.some(b=>sq(a,b)<.868**2))continue
      if(!openLane(nodes,a))continue
      home=a;best=score
    }
    if(!home||best>46)break
    homes.push(home)
  }
  return {s,side,nodes,homes,seed,desk,x:p.x,z:p.z,y:p.y,
    ox:side*Math.cos(p.heading),oz:side*Math.sin(p.heading)}
}

export function crowdPlan(track,course){
  const side=track.id==='balea'?1:-1
  const gatherings=track.circuit?lookouts[track.id]||[]:[[4.8,1,3,'start'],[14.8,side,3],...(lookouts[track.id]||[]),
    [-10,1,4],[track.length+6.6,side,3,'finish']]
  const groups=[],people=[]
  for(const [mark,side,count,desk] of gatherings){
    const s=mark<0?track.length+mark:mark
    const seed=track.length*8147+(s+41)*57+side*26819
    let best
    for(const shift of desk?[0,1.6,-1.6]:[0,6,-6,12,-12,21,-21]){
      const group=stand(track,course,s+shift,side,count,seed,desk)
      if(!best||group.homes.length>best.homes.length)best=group
      if(best.homes.length===count)break
    }
    if(best.homes.length<(desk?1:2))continue
    best.ids=[]
    const rand=random(seed+27003)
    for(let i=0;i<best.homes.length;i++){
      const home=best.homes[i],id=people.length
      best.ids.push(id)
      people.push({id,group:groups.length,home:home.n,seed:Math.floor(rand()*1e8),
        yaw:Math.atan2(-best.ox,-best.oz)+side*(.4+rand()*.44),
        role:desk&&i===0?desk:i===1&&rand()<.52?'camera':rand()<.48?'wave':'watch',
        step:rand(),pace:4.29+1.44*rand(),late:.052+.117*rand()})
    }
    // Keep poles on the edge of a cluster and leave the marshals and
    // photographers' hands free. Keep the existing escape lanes unchanged.
    const fans=best.ids.map(i=>people[i]).filter(p=>p.role==='watch'||p.role==='wave')
    if(fans.length&&(desk||groups.length%3===1||best.homes.length>4)){
      const bearer=side>0?fans.at(-1):fans[0]
      bearer.flag=true
      bearer.role='wave'
    }
    if(!desk&&best.ids.length>=3&&!best.ids.some(i=>people[i].role==='camera')&&groups.length%3===2){
      const photographer=fans.find(p=>!p.flag)
      if(photographer)photographer.role='camera'
    }
    groups.push(best)
  }
  return {groups,people}
}
