import * as T from 'three'
import {batch,surface,tube,canvasMap,seeded} from './cabParts.js'
import {fabric,stitching} from './drivingSuit.js'
import {smooth,mix,tau} from './extSurface.js'
const V=T.Vector3
const {sin,cos,exp}=Math
const falloff=x=>exp(-x*x)

// Suede patches on a faded red glove. The UV seam runs down the palm.
// Mirror the embroidery independently of the mirrored left-hand mesh.
function palmMap(side){
  return canvasMap(640,512,(ctx,w,h)=>{
    const rand=seeded(71)
    const ivory='#ede0bf',leather='#372b25',red='#aa2d20',slate='#343335'
    ctx.fillStyle=red;ctx.fillRect(0,0,w,h)
    for(let i=0;i<330;i++){
      const x=rand()*w,y=rand()*h
      const g=ctx.createRadialGradient(x,y,0,x,y,18+67*rand())
      g.addColorStop(0,rand()<.43?'#f4af7932':'#33151239')
      g.addColorStop(1,'#67472b00');ctx.fillStyle=g;ctx.fillRect(x-85,y-85,170,170)
    }
    for(const x of [0,w]){
      ctx.fillStyle=leather
      ctx.beginPath();ctx.ellipse(x,402,139,220,0,0,tau);ctx.fill()
    }
    // The reinforcement narrows at the wrist and has a scallop at each
    // finger. A fine welt runs around the edge of the stitched insert.
    ctx.beginPath()
    ctx.moveTo(247,243)
    ctx.bezierCurveTo(230,319,173,307,180,405)
    for(let j=0;j<4;j++)ctx.quadraticCurveTo(215+j*70,469,250+j*70,405)
    ctx.bezierCurveTo(467,307,410,319,393,243)
    ctx.closePath()
    ctx.strokeStyle='#461c13';ctx.lineWidth=14;ctx.stroke()
    ctx.strokeStyle='#d5bd98';ctx.lineWidth=8;ctx.stroke()
    const panel=ctx.createLinearGradient(0,250,0,440)
    panel.addColorStop(0,slate);panel.addColorStop(.8,'#565051');panel.addColorStop(1,leather)
    ctx.fillStyle=panel;ctx.fill()
    ctx.save()
    ctx.setLineDash([6,4]);ctx.strokeStyle='#2e1d18';ctx.lineWidth=2;ctx.stroke()
    ctx.restore()
    for(let row=0;row<6;row++)for(let i=-5;i<=5;i++){
      const x=320+18*i+row%2*9,y=294+19*row+4*sin(i*.4)
      if(Math.abs(x-320)>63+.52*(y-290))continue
      for(const [dy,c] of [[2.3,'#aa9889'],[0,'#281d19'],[-.7,'#181415']]){
        ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y+dy,3.8,4,0,0,tau);ctx.fill()
      }
    }
    for(const x of [166,463])stitching(ctx,x,0,x,h,1.56)
    ctx.fillStyle='#252225';ctx.fillRect(0,116,w,92)
    ctx.fillStyle='#722118';ctx.fillRect(0,124,w,75)
    for(const line of [14,109,130,194,215])stitching(ctx,0,line,w,line,1.9)
    ctx.save()
    ctx.translate(441,162)
    ctx.scale(-.78*side,-.89)
    ctx.fillStyle='#191e29';ctx.fillRect(-97,-40,194,80)
    ctx.strokeStyle=ivory;ctx.lineWidth=4;ctx.strokeRect(-92,-36,184,72)
    ctx.fillStyle=ivory
    ctx.textAlign='center'
    ctx.font='italic 900 50px Arial, sans-serif'
    ctx.fillText('UAP',0,11,144)
    for(const [i,c] of ['#3270b2','#edb82d','#db3c1f'].entries()){
      ctx.fillStyle=c;ctx.fillRect(-72+i*48,17,48,9)
    }
    ctx.restore()
    for(let i=0;i<26000;i++){
      ctx.fillStyle=rand()<.66?'#13090445':'#ffe6c42f'
      ctx.fillRect(rand()*w,rand()*h,rand()*3,rand()*2)
    }
  })
}
export function gloveLeather(){
  const grain=fabric(856)
  grain.repeat.set(2.4,1.6)
  const opts={bumpMap:grain,bumpScale:.00031,roughness:.794,metalness:0}
  const leather=new T.MeshStandardMaterial({...opts,color:0x725046})
  const palm=new T.MeshStandardMaterial({...opts,map:palmMap(1)})
  const left=new T.MeshStandardMaterial({...opts,map:palmMap(-1)})
  const seam=new T.MeshStandardMaterial({color:0x53281e,roughness:.86})
  const bind=new T.MeshStandardMaterial({color:0x242126,roughness:.72})
  const thumb=new T.MeshStandardMaterial({...opts,map:thumbBack()})
  return {leather,palm,left,seam,bind,thumb}
}

// Coordinates are in the plane of the wheel. The palm is rolled 0.57 rad
// around its tangent. Maintain contact with the curved 19.2 mm resin rim.
const unroll=new T.Quaternion().setFromAxisAngle(new V(0,1,0),.57)
const roll=unroll.clone().invert()
function contact(q){
  const r=Math.hypot(189+q.x,q.y),d=Math.hypot(r-189,q.z)
  if(d<9.5){
    const k=9.5/Math.max(.01,d)
    q.x+= (r-189)*(k-1)*(189+q.x)/r
    q.y+= (r-189)*(k-1)*q.y/r
    q.z*=k
  }
  return q
}
const local=q=>contact(q).applyQuaternion(unroll).multiplyScalar(.001).toArray()

// Keep a consistent back seam through the knuckle, first and last joints.
// The fingertips unfold away from the back of the wheel before the wrist
// lifts. Both open and closed meshes have the same rings and seam winding.
function finger(parent,m,index,open){
  const y=29.4-index*19.68,x=-y*y*.00252
  const spread=(1.34-index)*open
  const r=[10.4,10.8,10.2,9.3][index]
  const end=index===3?4:0
  const heel=[10,-(1.48-index)*6.8,28]
  const curled=[heel,[16,0,23],[20.7,1,7],[19.1,1,-7],
    [9,0,-17],[-4+end,-2,-18],[-9+end,-4,-12-end]]
  const lifted=[heel,[17,0,23],[24.6,1,8],[28,1,-7],
    [29,1,-24+end],[24,0,-35+end],[17,-1,-43+end*2]]
  const curve=new T.CatmullRomCurve3(curled.map(([a,b,c],i)=>{
    const l=lifted[i]
    return new V(x+mix(a,l[0],open),y+mix(b,l[1],open)+spread*i*.56,mix(c,l[2],open))
  }))
  const n=24,rows=[]
  for(let i=0;i<=n;i++){
    const t=i/n,axis=curve.getTangentAt(t)
    const a=new V(0,1,0).addScaledVector(axis,-axis.y).normalize()
    const b=new V().crossVectors(axis,a)
    const cap=Math.sqrt(Math.max(.00001,1-Math.max(0,(t-.873)/.127,1-t/.161)**2))
    const gathers=1-.091*falloff((t-.376)*32)-.065*falloff((t-.723)*42)
    rows.push({p:curve.getPointAt(t),a,b,
      radius:r*(1.053-.21*t+.105*falloff((t-.38)*11))*gathers*cap})
  }
  function at(i,u){
    const {p,a,b,radius}=rows[i]
    return local(p.clone().addScaledVector(a,radius*cos(u)*.99).addScaledVector(b,radius*sin(u)))
  }
  surface(parent,m.leather,16,n,(u,v,j,i)=>at(i,u*tau))
  if(!m.bare)tube(parent,m.seam,.00043,rows.slice(2,n).map((_,k)=>at(k+2,.65)),20,5)
}

// Separate the chamois gusset and the lighter, stitched thumb back. The
// leather gathers on the joint and wears smooth where it meets the rim.
function thumbBack(){
  return canvasMap(384,512,(ctx,w,h)=>{
    const rand=seeded(663)
    const dye=ctx.createLinearGradient(0,0,w,0)
    for(const [t,col] of [[0,'#352724'],[.17,'#503b33'],[.265,'#765443'],
      [.271,'#8a241b'],[.41,'#be3d26'],[.56,'#ba3521'],[.67,'#932119'],
      [.677,'#764f34'],[.82,'#513a30'],[1,'#352724']])dye.addColorStop(t,col)
    ctx.fillStyle=dye;ctx.fillRect(0,0,w,h)
    for(const x of [104,258]){
      stitching(ctx,x,0,x,h,2.1)
      stitching(ctx,x+(x<140?8:-8),0,x+(x<140?8:-8),h,1.42)
    }
    for(let i=0;i<9600;i++){
      ctx.fillStyle=rand()<.52?'#4b280c22':'#f9f2d955'
      ctx.fillRect(rand()*w,rand()*h,rand()*2.6,rand()*2.7)
    }
    for(let row=0;row<6;row++){
      for(let j=-1;j<2;j++){
        const x=165+22*j+(row%2)*9,y=89+row*22
        for(const [dy,c] of [[2.3,'#d97d5c'],[0,'#6d2e20'],[-.6,'#39201b']]){
          ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y+dy,3.8,3.1,0,0,tau);ctx.fill()
        }
      }
    }
    const shade=ctx.createLinearGradient(0,275,0,h)
    shade.addColorStop(0,'rgba(63,35,15,0)');shade.addColorStop(1,'rgba(63,35,15,.51)')
    ctx.fillStyle=shade;ctx.fillRect(0,275,w,h-275)
  })
}

// Radial, tangential and column coordinates in mm, measured from the
// centre of the rim. Widen into the heel of the hand, then flatten the
// distal pad against the *inside* of the wheel. The wrist rolls separately.
function thumb(hand,m,open){
  const curve=new T.CatmullRomCurve3([
    [-8,-38,51],[-10,-24,49],[-11,-8,44],[-9.4,8,35],[-9.6,20,28.6],
    [-12.7,31,20.1],[-14.3,40.5,15.8],[-15,49.5,13.4]
  ].map(p=>new V(...p)))
  const n=44,rows=[]
  for(let i=0;i<=n;i++){
    const t=i/n,p=curve.getPointAt(t),axis=curve.getTangentAt(t)
    const reach=smooth((t-.29)/.71)*open
    p.x-=17*reach
    p.y+=5*reach
    p.z+=9*reach
    const a=new V(1,0,0).addScaledVector(axis,-axis.x).normalize()
    const b=new V().crossVectors(a,axis)
    rows.push({p,a,b})
  }
  surface(hand,m.thumb,28,n,(u,t,j,i)=>{
    const {p,a,b}=rows[i]
    const theta=(u-.5)*tau+.38+.29*sin(3*t)
    const across=sin(theta),back=cos(theta)
    const pad=smooth(t/.214)*(1-smooth((t-.286)/.398))
    const tip=Math.max(0,(t-.904)/.096)
    const cap=Math.sqrt(Math.max(.00002,1-tip*tip))
    const joint=t-.681+.024*across
    const fold=1.34*falloff(joint*16)-.98*falloff((joint+.038)*64)
      -.84*falloff((joint-.048)*69)-.36*falloff((joint-.078)*82)
    const web=1.4*falloff((t-.365+.097*across)*26)
    const size=cap*(.45+.55*smooth(t/.181))
    const width=size*(10.49+9.8*pad+fold+.7*falloff((t-.86)*15))
    const depth=size*(9.63+5.4*pad+fold-web)
    const q=p.clone().addScaledVector(a,width*across)
      .addScaledVector(b,depth*back*(1-.022*back))
    return local(q)
  })
}

// A bare hand has no gathers, and its wrist disappears into the shirt cuff.
function palmSurface(u,t,bare=false){
  const a=(u-.5)*tau
  const z=-9+135*t
  const y=-.78*Math.max(0,z-8)-.14*Math.max(0,z-54)
  const back=cos(a),across=sin(a)
  const band=bare?0:falloff((z-84)*.115)
  const size=(bare?.93-.1*smooth((z-52)/40):1)-.139*falloff((z-68)*.047)+.046*band-.068*smooth((z-65)/24)
  const base=1-.87*(1-smooth(t/.152))
  const drape=(1.48*falloff((z-55)*.067)+1.16*falloff((z-101)*.088))*(bare?.07:1)
  const wrinkle=sin(z*.37+across*2+cos(a*3))+.65*sin(z*.49+3*a)
  const x=21+5.3*sin(t*2.7)-10*across**2*(1-t)
  const depth=21.4+11*smooth((z-19)/83)+2*band
  const height=44-7.5*smooth(z/81)+1.4*band
  const knuckles=2.85*sin(12*across+.36)*falloff((z-16)*.066)*Math.max(0,back)
  const ridges=knuckles+wrinkle*drape
  const dx=back*(base*depth*size+ridges)
  const indexFold=falloff((u-.674)*11)*falloff((z-19)*.054)
  const dy=across*(base*height*size+ridges)+8.7*indexFold
  return local(new V(x+dx,y+dy,z-.175*dy+.103*dx+5.1*indexFold).applyQuaternion(roll))
}

function pattern(m,open){
  const hand=new T.Group(),palmAt=(u,t)=>palmSurface(u,t,m.bare)
  surface(hand,m.palm,44,52,palmAt)
  // The ribbed inner gaiter closes against the end of the sleeve, even
  // at full wrist flexion. Only the bound edge is exposed at rest.
  surface(hand,m.bind,44,7,(u,v)=>{
    const [x,y,z]=palmAt(u,1)
    const t=1-v*v
    return [mix(.024,x,t),mix(-.112,y,t),mix(.144,z,t)+.008*sin(v*Math.PI)]
  })
  for(let i=0;i<4;i++)finger(hand,m,i,open)
  thumb(hand,m,open)
  if(m.bare){
    batch(hand)
    return hand
  }
  const edge=(u,start,end,n)=>Array.from({length:n+1},(_,i)=>palmSurface(u,mix(start,end,i/n)))
  for(const u of [.259,.716])tube(hand,m.seam,.00071,edge(u,.104,u>.5?.393:.98,17),30,6)
  for(const v of [.582,.78,.984]){
    const line=Array.from({length:51},(_,i)=>palmSurface(i/50,v))
    tube(hand,v>.77?m.bind:m.seam,v>.98?.0018:.00116,line,50,6)
  }
  batch(hand)
  return hand
}

function tailor(m){
  const shape=pattern(m,0),relaxed=pattern(m,1)
  shape.children.forEach((part,i)=>{
    const g=part.geometry,other=relaxed.children[i].geometry
    if(part.material===m.thumb)part.name='Thumb'
    if(part.material===m.leather)part.name='Fingers'
    if(part.name||part.material===m.seam){
      g.morphAttributes.position=[other.attributes.position]
      g.morphAttributes.normal=[other.attributes.normal]
      part.updateMorphTargets()
    }
  })
  return shape
}

export function drivingGlove(parent,side,m){
  m.pattern??=tailor(m)
  const hand=m.pattern.clone()
  if(side<0)for(const part of hand.children)if(part.material===m.palm)part.material=m.left
  hand.name=side<0?'Left driving glove':'Right driving glove'
  hand.scale.x=side
  parent.add(hand)
  return hand
}
