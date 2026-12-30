import {finish} from '../../steps.js'
import {field,cast,mix,ramp,topAt,archPoint} from './shape.js'
import {cut,lattice,spread,gap,hem,lip,raw} from './cut.js'
import {lines} from './lines.js'
import {handleLoop} from './trim.js'

const {atan2,cos,sin,PI}=Math
const back=list=>[...list].reverse()

// Drawings the panels are triangulated on. From the side, with the view
// tipping over the top of an axis so that it follows the roof and the wings.
// The pressed edge under the doors is drawn taller than it is, which makes the
// triangles run along the fold instead of across it.
const foot=.342,tall=3.4
const flank=axis=>({
  to:([x,y,z])=>{const [ax,ay,r]=axis(z);return [z,y<=foot?foot-(foot-y)*tall:y<=ay?y:ay+r*atan2(y-ay,x-ax)]},
  at:(z,v)=>{
    const [ax,ay,r]=axis(z),a=v<=ay?0:(v-ay)/r
    return cast(field,[ax,v<foot?foot-(foot-v)/tall:Math.min(v,ay),z],[cos(a),sin(a),0],0,.95)
  }
})
// The bonnet folds down over the grille: the same trick, following the fold.
const nosed=edge=>{
  const Y=.7,Z=-1.85,R=.15,wide=.1,k=2.6
  const roll=([,y,z])=>z>Z?z:Z-R*atan2(Z-z,y-Y)
  const line=edge.map(p=>[p[0],roll(p)]),start=x=>{
    let i=1;while(i<line.length-1&&line[i][0]<x)i++
    const [a,b]=[line[i-1],line[i]]
    return a[1]+(b[1]-a[1])*Math.max(0,Math.min(1.4,(x-a[0])/(b[0]-a[0]||1)))
  }
  return {
    to:p=>{const t=roll(p)-start(p[0]);return [p[0],-2+(t<wide?t*k:t+wide*(k-1))]},
    at:(x,v)=>{
      const t=v+2,s=start(x)+(t<wide*k?t/k:t-wide*(k-1))
      if(s>Z)return [x,topAt(x,s),s]
      const a=(Z-s)/R
      return cast(field,[x,Y,Z],[0,cos(a),-sin(a)],0,.6)
    }
  }
}
const plan={to:([x,,z])=>[x,z],at:(x,z)=>[x,topAt(x,z),z]}
const wingAxis=z=>[mix(.5,.42,ramp(z,-1.2,-.85)),mix(.68,.8,ramp(z,-1.3,-.9)),.26]
const doorAxis=()=>[.4,1.25,.25]
const quarterAxis=z=>[mix(.4,.45,ramp(z,.9,1.4)),mix(1.25,.97,ramp(z,.9,1.4)),.25]
// The lid turns from the deck down the back of the car over a tight edge.
export const lidSheet=(()=>{
  const R=.3,wide=.042,k=3,edge=x=>R*(52.5-22*x*x)*PI/180
  return {
    to:([x,y,z])=>{const t=R*atan2(z-1.8,y-.92)-edge(x);return [x,Math.abs(t)<wide?t*k:t+Math.sign(t)*wide*(k-1)]},
    at:(x,v)=>{
      const a=(edge(x)+(Math.abs(v)<wide*k?v/k:v-Math.sign(v)*wide*(k-1)))/R
      return cast(field,[x,.92,1.8],[0,cos(a),sin(a)],0,.6)
    }
  }
})()

// Cuts a line of the skin where the drawing reaches v.
const parted=(line,sheet,v)=>{
  const q=line.map(sheet.to),i=q.findIndex((p,k)=>k&&(p[1]-v)*(q[k-1][1]-v)<=0)
  const t=(v-q[i-1][1])/(q[i][1]-q[i-1][1]),at=sheet.at(q[i-1][0]+(q[i][0]-q[i-1][0])*t,v)
  return [[...line.slice(0,i),at],[at,...line.slice(i)]]
}

// The car's centre line, where the two halves meet.
const seam=(a,b,sheet)=>{
  const p=sheet.to(a)[1],q=sheet.to(b)[1],n=Math.round(Math.abs(q-p)/.034)
  return Array.from({length:n+1},(_,i)=>i&&i<n?sheet.at(0,p+(q-p)*i/n):i?b:a)
}
// Rings of points round a wheel opening, close together where the metal turns
// into the raised lip.
function fan(end,from,to,sheet){
  const out=[],rad=PI/180
  const rows=[.012,.024,.036,.046,.055,.063,.071,.079,.087,.095,.103,.112,.124,.142]
  for(const [j,d] of rows.entries()){
    const n=Math.round((to-from)*rad*(.36+d)/.0145)
    for(let i=0;i<=n;i++){
      const [z,y]=archPoint(end,(from+(to-from)*(i+(j&1?.5:0))/n)*rad,d)
      out.push([z,y<foot?foot-(foot-y)*tall:y,.0062])
    }
  }
  return out
}
// Rows of points that run along an outline on both of its sides, for edges where
// the metal turns quickly. Reflections there would otherwise break up in steps.
const beside=(sheet,line,rows=[.0095,.0185,.029,.041],step=.0125)=>{
  const q=spread(line.map(sheet.to),step)
  return rows.flatMap((d,j)=>q.flatMap((p,i)=>{
    const a=q[Math.max(0,i-1)],b=q[Math.min(q.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=(b[0]-a[0])/l,v=(b[1]-a[1])/l,t=j&1?.5*step:0
    return [1,-1].map(s=>[p[0]+u*t-s*v*d,p[1]+v*t+s*u*d,.0066])
  }))
}
const bowl={inset:.0002,roll:.0032,depth:.002}
// Rows that follow the pressed edge under the doors.
const rows=(z0,z1,list,dz=.03)=>list.flatMap((y,j)=>{
  const n=Math.max(1,Math.round((z1-z0)/dz))
  return Array.from({length:n+1},(_,i)=>[z0+(z1-z0)*(i+(j&1?.5:0))/n,foot-(foot-y)*tall,.016])
})
const sillRows=[.2365,.245,.253,.261,.269,.277,.285,.293,.301,.309]

// The metal of the right side and the middle. Mirrored for the left.
let made
export const panels=()=>made??finish(panelSteps())
// Cutting them out takes a while the first time. A menu can pause in between.
export function* panelSteps(){
  if(made)return made
  const l=lines()
  const hood=nosed([...l.grilleTop,...l.lampTop.slice(1)]),wing=flank(wingAxis),door=flank(doorAxis),quarter=flank(quarterAxis)
  const side=[[gap,back(l.sillSeam)],[gap,l.footFront],[gap,l.footRear],[gap,back(l.rearDoorBack)],[gap,back(l.rearDoorTop)],[gap,back(l.doorTop).slice(0,-1).filter(p=>p[2]>-.338)],
    [gap,l.ditch],[lip,l.backSide],[gap,l.lidSide.filter(p=>p[1]>1.0765)],[gap,l.lampTopRear],[gap,l.lampOuter],[gap,l.bandSideRear],[hem,back(l.archRear)],[hem,back(l.sillFoot)]]
  const grip=[0,1].map(handleLoop)
  const fill=[...beside(quarter,l.ditch,[.0095,.0185,.029,.041,.054]),...beside(quarter,l.backSide,[.0095,.0185,.029,.041,.054,.068]),...beside(quarter,l.lidSide.filter(p=>p[1]>1.0765),[.0095,.0185,.029,.041,.054,.068]),...beside(quarter,l.bandSideRear),...fan(1,62,196,quarter),...rows(-.82,1.0,sillRows),...lattice(.75,1.99,.3,1.62,.034),...lattice(-.35,1.1,1.4,1.62,.03,.012)]
  const crease=.03,[lidDeck,lidRear]=parted(l.lidSide,lidSheet,crease),brow=lidSheet.to(lidRear[0])[0]
  const fold=Array.from({length:49},(_,i)=>i?lidSheet.at(brow*(1-i/48),crease):lidRear[0])
  const cuts={}
  yield
  cuts.wing=cut(field,wing,[[[gap,back(l.doorFront)],[gap,l.sillSeam],[hem,l.wingFoot],[hem,l.archFront],[gap,back(l.bandSide)],[gap,back(l.lampSide)],[gap,back(l.bonnetSide)],[gap,back(l.wingTop)]]],
      [...beside(wing,l.bandSide),...beside(wing,l.lampSide),...beside(wing,l.bonnetSide,[.0095,.0185,.029,.041,.054,.068]),...beside(wing,l.wingTop),...fan(-1,-14,121,wing),...rows(-.965,-.84,[...sillRows,.317,.326]),...lattice(-1.78,-.83,.3,1.1,.032)])
  yield
  cuts.frontDoor=cut(field,door,[[[gap,l.doorFront],[gap,l.doorTop],[gap,l.centre],[gap,back(l.footFront)]],[[hem,l.windowFront]],[[bowl,grip[0]]]],
      [...beside(door,[...grip[0],grip[0][0]],[.008,.017]),...beside(door,l.doorTop),...rows(-.83,.12,[.326,.337]),...lattice(-.88,.27,.35,1.62,.034),...lattice(-.8,.25,1.0,1.62,.02,.012)])
  yield
  cuts.rearDoor=cut(field,door,[[[gap,back(l.centre)],[gap,l.rearDoorTop],[gap,l.rearDoorBack],[gap,back(l.footRear)]],[[hem,l.windowRear]],[[bowl,grip[1]]]],
      [...beside(door,[...grip[1],grip[1][0]],[.008,.017]),...beside(door,l.rearDoorTop),...fan(1,95,196,door),...rows(.14,.78,[.326,.337]),...lattice(.12,1.12,.35,1.62,.034),...lattice(.28,1.1,1.0,1.62,.02,.012)])
  yield
  cuts.quarter=cut(field,quarter,[side],fill)
  yield
  cuts.quarterFlap=cut(field,quarter,[side,[[gap,l.flap]]],fill)
  yield
  cuts.flap=cut(field,quarter,[[[gap,l.flap]]],lattice(1.2,1.4,.83,.98,.03))
  yield
  cuts.bonnet=cut(field,hood,[[[gap,l.bonnetBack],[gap,l.bonnetSide],[gap,back(l.lampTop)],[gap,back(l.grilleTop)],[raw,seam(l.grilleTop[0],l.bonnetBack[0],hood)]]],
      [...beside(hood,l.bonnetSide),...lattice(.028,.72,-1.985,-1.74,.028,.0245),...lattice(.03,.74,-1.72,-.9,.034)],{seam:true})
  yield
  cuts.roof=cut(field,plan,[[[gap,l.screenTop],[gap,l.ditch],[gap,back(l.backTop)],[raw,seam(l.backTop[0],l.screenTop[0],plan)]]],
      [...beside(plan,l.ditch),...lattice(.035,.6,-.41,1.12,.04)],{seam:true})
    // Deck and back of the lid carry different paint: one skin, parted at the fold.
  yield
  cuts.lidTop=cut(field,lidSheet,[[[gap,l.lidFront],[gap,lidDeck],[raw,fold],[raw,seam(fold.at(-1),l.lidFront[0],lidSheet)]]],
      [...beside(lidSheet,lidDeck),...lattice(.028,.65,-.6,crease,.03)],{seam:true})
  yield
  cuts.lidBack=cut(field,lidSheet,[[[raw,back(fold)],[gap,lidRear],[gap,l.lidFoot],[raw,seam(l.lidFoot.at(-1),fold.at(-1),lidSheet)]]],
      [...beside(lidSheet,lidRear),...lattice(.028,.65,crease,.7,.03)],{seam:true})
  return made??=cuts
}
