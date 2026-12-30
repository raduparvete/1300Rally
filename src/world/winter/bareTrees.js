import * as T from 'three'
import {canvas,clamp,geometry,mix,random,TAU} from '../core.js'

// Leafless trees with the last snowfall still on their boughs. Trunks and
// limbs are solid down to the thickness of a wrist. Beyond that, sprays of
// drawn twigs carry the fine tracery. The crown of each species is grown
// from its habit, with all lengths as fractions of the height of the tree.
const V=T.Vector3
const habits={
  // Street and park limes: a tall dome on steeply rising limbs.
  lime:{seed:71,foot:.2,leader:.93,limbs:19,reach:[.20,.34,.31,.22,.07],rise:[.25,1.25],lift:.34,gnarl:.17,ratio:.62,forks:[5,3],girth:.0135,twig:.135,sheet:[0,2],sprays:3},
  // Solitary oaks: a short thick bole and long crooked limbs.
  oak:{seed:1409,foot:.15,leader:.62,limbs:12,reach:[.44,.56,.52,.46,.3],rise:[.04,.9],lift:.24,gnarl:.42,ratio:.6,forks:[6,4],girth:.027,twig:.125,sheet:[4,6],sprays:3},
  // Forest and hillside trees: a long stem with a narrow, open crown.
  ash:{seed:233,foot:.34,leader:.97,limbs:17,reach:[.13,.21,.22,.17,.05],rise:[.5,1.2],lift:.4,gnarl:.19,ratio:.6,forks:[4,3],girth:.0098,twig:.115,sheet:[0,2],sprays:3},
  // Plum, apple and walnut in the gardens: low, wide and pruned.
  orchard:{seed:907,foot:.24,leader:.52,limbs:9,reach:[.34,.45,.46,.4,.3],rise:[.45,1.15],lift:.5,gnarl:.3,ratio:.62,forks:[6,4],girth:.0215,twig:.21,sheet:[4,6],sprays:3},
  // Hazel, blackthorn and lilac: many stems from the ground.
  shrub:{seed:55,foot:.01,leader:.05,limbs:9,reach:[.62,.7,.62,.6,.5],rise:[.7,1.35],lift:.22,gnarl:.27,ratio:.5,forks:[3,2],girth:.0085,twig:.36,sheet:[6,8],sprays:2},
  // Lombardy poplars by the river.
  poplar:{seed:419,foot:.07,leader:.98,limbs:25,reach:[.09,.16,.17,.14,.05],rise:[1.05,1.4],lift:.5,gnarl:.1,ratio:.55,forks:[4,2],girth:.0105,twig:.095,sheet:[0,2],sprays:3}
}
export const bareKinds=Object.keys(habits)

const curve=(list,t)=>{
  const u=clamp(t,0,.9999)*(list.length-1),i=Math.floor(u)
  return mix(list[i],list[i+1],u-i)
}
// A variant is another tree of the same species.
export function bareTree(name,variant=0){
  const h=habits[name],r=random(h.seed+variant*977),up=new V(0,1,0)
  const wood={pos:[],col:[],uv:[],idx:[]},crown={pos:[],col:[],uv:[],idx:[]}
  // Snow settles on the upper side of whatever lies flat enough to hold it.
  function tube(points,radii,sides,lit){
    const {pos,col,uv,idx}=wood
    let run=0
    points.forEach((p,i)=>{
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],d=b.clone().sub(a).normalize()
      const x=new V().crossVectors(d,Math.abs(d.y)>.93?new V(0,0,1):up).normalize(),y=new V().crossVectors(x,d).normalize()
      if(i)run+=p.distanceTo(points[i-1])
      const flat=1-d.y*d.y,heap=(.0011+.5*radii[i])*flat
      for(let j=0;j<=sides;j++){
        const t=TAU*j/sides,n=x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y,Math.sin(t))
        const q=p.clone().addScaledVector(n,radii[i]*(1+.07*Math.sin(3*t+i)))
        q.y+=heap*Math.max(0,n.y)
        pos.push(q.x,q.y,q.z);uv.push(j/sides,run*7);col.push(lit,lit,lit)
        if(i&&j){
          const k=pos.length/3-1,m=sides+1
          idx.push(k-m-1,k-m,k-1,k-m,k,k-1)
        }
      }
    })
  }
  // A flat spray of twigs growing from a point along a direction.
  function spray(p,d,size,lit,turn){
    const {pos,col,uv,idx}=crown,slot=h.sheet[0]+Math.floor(r()*(h.sheet[1]-h.sheet[0])),q=pos.length/3
    const side=new V().crossVectors(d,Math.abs(d.y)>.9?new V(1,0,0):up).normalize().applyAxisAngle(d,turn)
    const n=new V().crossVectors(side,d),bow=(r()-.5)*.24*size,flip=r()<.5?-1:1,steps=2
    for(let i=0;i<=steps;i++)for(const s of [-1,1]){
      const t=i/steps,c=p.clone().addScaledVector(d,size*t).addScaledVector(side,s*size*.5).addScaledVector(n,bow*4*t*(1-t)-Math.abs(s)*.06*size*t)
      pos.push(c.x,c.y,c.z);col.push(lit,lit,lit)
      uv.push((slot%4+.5+flip*s*.485)/4,(slot<4?.5:0)+.006+t*.488)
      if(i&&s>0){const k=pos.length/3-1;idx.push(k-3,k-2,k-1,k-2,k,k-1)}
    }
  }
  function limb(p,d,length,radius,order){
    const steps=order===1?6:3,points=[p.clone()],radii=[radius],dirs=[d.clone()]
    for(let i=1;i<=steps;i++){
      d=d.clone()
      d.x+=(r()-.5)*2*h.gnarl;d.z+=(r()-.5)*2*h.gnarl;d.y+=(r()-.45)*1.5*h.gnarl+h.lift/steps*(1-Math.max(0,d.y))
      d.normalize()
      p=p.clone().addScaledVector(d,length/steps)
      points.push(p);dirs.push(d);radii.push(mix(radius,.0011,(i/steps)**.75))
    }
    tube(points,radii,order===1?5:3,order===1?.8:.92)
    const at=t=>{const u=clamp(t,0,.999)*steps,i=Math.floor(u);return [points[i].clone().lerp(points[i+1],u-i),dirs[i+1],mix(radii[i],radii[i+1],u-i)]}
    const phase=r()*TAU,n=h.forks[order-1]
    if(order<2)for(let i=0;i<n;i++){
      const t=.24+.76*(i+.8*r())/n,[o,v,w]=at(t)
      // Side branches fan out to both sides more than up and down.
      const turn=phase+i*2.4+r()*.7,x=new V().crossVectors(v,up).normalize(),y=new V().crossVectors(x,v)
      const open=.62+.52*r(),c=v.clone().multiplyScalar(Math.cos(open)).addScaledVector(x,Math.sin(open)*Math.cos(turn)).addScaledVector(y,Math.sin(open)*Math.sin(turn)*.72)
      limb(o,c.normalize(),length*h.ratio*(1.05-.55*t)*(.72+.5*r()),Math.min(w*.72,radius*.55),order+1)
    }
    const m=order===1?h.sprays+1:h.sprays
    for(let i=0;i<m;i++){
      const t=order===1?.55+.45*(i+r()*.6)/m:.2+.8*(i+.7*r())/m,[o,v]=at(t),x=new V().crossVectors(v,up).normalize()
      const s=i%2?1:-1,c=v.clone().addScaledVector(x,s*(i===m-1?.1:.75)*(.6+.6*r()))
      c.y+=.16*(r()-.25);c.normalize()
      spray(o,c,h.twig*(.74+.5*r()),.80+.28*r(),(r()-.5)*2.5)
    }
  }
  // The stem, with a flare at the root.
  const n=9,points=[],radii=[]
  let x=0,z=0
  for(let i=0;i<=n;i++){
    const t=i/n
    points.push(new V(x,-.03+t*(h.leader+.03),z))
    radii.push(h.girth*(1-.86*t**1.15)*(i===0?1.7:i===1&&h.leader>.3?1.12:1))
    x+=(r()-.5)*h.gnarl*.055;z+=(r()-.5)*h.gnarl*.055
  }
  if(name!=='shrub')tube(points,radii,8,.74)
  const phase=r()*TAU
  for(let i=0;i<h.limbs;i++){
    const f=(i+.55*r())/h.limbs,y=h.foot+(h.leader-h.foot)*f,u=clamp((y+.03)/(h.leader+.03)*n,0,n-.001),k=Math.floor(u)
    const o=name==='shrub'?new V((r()-.5)*.09,-.02,(r()-.5)*.09):points[k].clone().lerp(points[k+1],u-k)
    const a=phase+i*2.39996+(r()-.5)*.7,climb=mix(h.rise[0],h.rise[1],f**.8)+(r()-.5)*.3
    const length=curve(h.reach,f)*(.82+.36*r())/Math.max(.55,Math.cos(climb*.72))
    limb(o,new V(Math.cos(a)*Math.cos(climb),Math.sin(climb),Math.sin(a)*Math.cos(climb)),length,Math.max(.0022,mix(radii[k],radii[k+1],u-k)*(.44+.2*r())),1)
  }
  if(h.leader>.5)for(let i=0;i<3;i++)spray(points[n].clone(),new V((r()-.5)*.7,1,(r()-.5)*.7).normalize(),h.twig*1.1,1,i*1.05)
  // Fit the height exactly, so that a planted size is a real one.
  let top=0,wide=0,foot=1
  for(const g of [wood,crown])for(let i=0;i<g.pos.length;i+=3)top=Math.max(top,g.pos[i+1])
  const k=1/top
  for(const g of [wood,crown])for(let i=0;i<g.pos.length;i++)g.pos[i]*=k
  for(let i=0;i<crown.pos.length;i+=3){wide=Math.max(wide,Math.hypot(crown.pos[i],crown.pos[i+2]));foot=Math.min(foot,crown.pos[i+1])}
  const mesh=g=>geometry(g.pos,g.idx,g.col,g.uv)
  return {wood:mesh(wood),crown:mesh(crown),aspect:2.02*wide,foot:Math.max(0,foot),bare:true}
}

// Eight drawn sprays. The upper row is fine and regular for limes, ash and
// poplar. Below are the knotted spurs of oak and fruit trees with a few
// brown leaves, then the straight rods of shrubs.
const N=512
let sheet
export function twigSheet(){
  if(!sheet){
    const r=random(6621)
    sheet=canvas(4*N,2*N,c=>{
      c.lineCap='round'
      for(let v=0;v<8;v++){
        c.save();c.translate((v%4)*N,Math.floor(v/4)*N)
        c.beginPath();c.rect(4,4,N-8,N-8);c.clip()
        const lines=[],leaves=[],knotty=v===4||v===5,rods=v>5
        const twig=(x,y,a,length,width,depth)=>{
          const steps=Math.max(2,Math.round(length/(rods?26:36))),bend=(r()-.5)*(knotty?.5:.16)
          let px=x,py=y
          for(let i=0;i<steps;i++){
            a+=bend/steps+(r()-.5)*(knotty?.55:.13)
            // Shoots turn up towards the light.
            a+=(-Math.PI/2-a)*(rods?.05:.035)
            const nx=px+Math.cos(a)*length/steps,ny=py+Math.sin(a)*length/steps,w=width*(1-.72*i/steps)
            lines.push([px,py,nx,ny,w]);px=nx;py=ny
            if(depth&&i>0){
              const s=(i%2?1:-1)*(r()<.85?1:-1)
              twig(px,py,a+s*(knotty?.95:rods?.42:.72)*(.75+.5*r()),length*(knotty?.42:.46)*(1.08-.55*i/steps)*(.7+.6*r()),width*.6,depth-1)
            }
          }
          if(knotty&&depth===0&&r()<.16)leaves.push([px,py,r()*TAU,5+7*r()])
        }
        if(rods)for(let i=0;i<5;i++)twig(N/2+(i-2)*17,N-4,-Math.PI/2+(i-2)*.2+(r()-.5)*.16,430-Math.abs(i-2)*38,5,2)
        else twig(N/2,N-4,-Math.PI/2+(r()-.5)*.16,440,knotty?8.5:6.5,3)
        for(const [a,b,d,e,w] of lines){
          const tone=.8+.45*r()
          c.strokeStyle=`rgb(${Math.round(67*tone)},${Math.round(54*tone)},${Math.round(46*tone)})`
          c.lineWidth=Math.max(1.4,w);c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.stroke()
        }
        for(const [x,y,a,l] of leaves){
          c.save();c.translate(x,y);c.rotate(a);c.fillStyle=`rgb(${108+Math.round(38*r())},${72+Math.round(20*r())},${44})`
          c.beginPath();c.ellipse(0,l*.5,l*.42,l*.8,0,0,TAU);c.fill();c.restore()
        }
        // A ridge of snow along the upper side, broken where it has fallen.
        // The finest and the steepest twigs have shed most of theirs.
        for(const [a,b,d,e,w] of lines){
          const l=Math.hypot(d-a,e-b)||1,level=Math.abs(d-a)/l
          if(r()<.62-.24*level-.05*w)continue
          const thick=(.5+2.3*level)*(.7+.7*r())
          let nx=(e-b)/l,ny=-(d-a)/l
          if(ny>0){nx=-nx;ny=-ny}
          const off=Math.max(1.5,w)*.42+thick*.36
          const t=228+Math.round(24*r())
          c.strokeStyle=`rgb(${t-5},${t},${Math.min(255,t+6)})`
          c.lineWidth=thick;c.beginPath();c.moveTo(a+nx*off,b+ny*off);c.lineTo(d+nx*off,e+ny*off);c.stroke()
        }
        c.restore()
      }
    },false).image
  }
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=2
  return map
}
