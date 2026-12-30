import * as T from 'three'
import {random} from '../noise.js'
import {mix,clamp} from './core.js'

const {sin,cos,PI}=Math
const tau=2*PI
const leather=0x291e18,ivory=0xf3e7d0,dark=0x221f20,navy=0x1e2c40
const colours=[0xb43321,0x985223,0xb98d43,0x336d78,0x622827,0x263e65,
  0x4c5f3d,0xc0ad8e,0x385452,0x7d4630,0x5c7283,0x343842,0x654152]

export function outfit(seed,role,wet,winter=false){
  const rand=random(seed),pick=a=>a[Math.floor(rand()*a.length)]
  const lady=rand()<.42,marshal=role==='start'||role==='finish'
  const jacket=marshal?0xc76519:pick(colours)
  const trousers=pick([0x4a5a72,0x344158,0x332c2c,0x59412e,0x5a5d5a,0x2a292c,0x2b4052])
  const knit=!wet&&!marshal&&rand()<.61
  const headgear=marshal?'peak':wet?pick(['wool','peak','wool','hood','peak','none']):
    pick(['peak','none','none','wool','none'])
  const kit={lady,jacket,trousers,knit,role,marshal,headgear,
    length:lady?pick([.94,.97,.925,.91]):pick([.964,.994,1.04,1.025,1.067]),
    size:lady?.856+rand()*.133:.955+rand()*.223,
    hat:marshal?ivory:pick([navy,0x4b372a,0xa23120,0x373f43,0x996c24,0x27201f]),
    accent:pick([0xe5d7b6,0xb42e16,0x233d68,0x492922,0xd18c27]),
    face:pick([0xfbe9d8,0xeccba9,0xfffcf8,0xe3c7b5,0xf5dfcc]),
    skin:pick([0xb47d59,0xdaa47c,0xdeac8c,0xd69b74]),boots:pick([leather,0x443020,0x1d1b19]),
    shade:.92+.11*rand(),scarf:wet&&rand()<.6,belt:rand()<.33,
    glasses:!wet&&rand()<.39,stache:!lady&&rand()<.53,hair:pick([0x281910,0x33231a,0x493225,0x201c1a]),
    pattern:knit?pick([1,1,1,3]):0,stripe:rand()<.45||marshal,
    faceWide:.91+rand()*.168,nose:.92+.15*rand(),stance:rand()}
  return winter?wrapUp(kit,rand):kit
}

// An hour in the snow: padded jackets over the hip, wool or lambskin on
// the head, a scarf for most of them and gloves for everybody.
const coats=[0x2c3645,0x43292b,0x2e3d33,0x5a3c26,0x24282e,0x24476a,0x8c2c26,0x5e646c,0x74583a,0x2f5a57,0x94521f,0x40425a,0x1f2126]
function wrapUp(k,rand){
  const pick=a=>a[Math.floor(rand()*a.length)]
  const headgear=k.marshal?'wool':pick(['wool','wool','fur','wool','hood','fur'])
  return {...k,winter:true,knit:false,glasses:false,headgear,quilt:rand()<.58,
    jacket:k.marshal?k.jacket:pick(coats),pattern:rand()<.3?2:0,
    trousers:pick([0x23272e,0x2d333c,0x37322d,0x2b3547,0x3b3b3d]),
    hat:headgear==='fur'?pick([0x1e1a18,0x33271f,0x5f5952,0x412e22]):
      pick([navy,0x6d1f22,0x373f43,0x3b4a3c,0x27201f,0xb9b2a4,0x274a6b]),
    accent:pick([0xc9c2b2,0x8c2a22,0x2a4266,0x4a4038,0x6f7378,0xb07a2c]),
    scarf:rand()<.74,gloves:pick([0x1f1d1c,0x3a2b20,0x2a313b,0x5c2622,0x46484a]),
    boots:pick([leather,0x3b2a1d,0x1a1a1b]),size:k.size*1.055}
}

// All dimensions are millimetres in the standing bind pose. A second
// weight joins the cloth on either side of the elbows, hips and knees.
export const joints=[[0,0,0],[0,286,0],[0,557,23]]
for(const side of [-1,1]){
  joints.push([side*192,514,0],[side*192,212,0],[side*192,-52,0],
    [side*95,0,0],[side*95,-439,0],[side*95,-868,0])
}

joints.push([0,0,0])

class Cloth{
  constructor(level){
    this.level=level
    this.pos=[];this.index=[];this.col=[];this.uv=[];this.j=[];this.w=[]
    this.color=new T.Color()
  }
  grid(n,m,bone,point){
    const base=this.pos.length/3,origin=joints[bone]
    for(let i=0;i<=m;i++)for(let k=0;k<=n;k++){
      const [x,y,z,colour,shade=1,u=.982,v=.971,second=bone,weight=0]=point(k/n,i/m,k,i)
      this.pos.push((x+origin[0])*.001,(y+origin[1])*.001,(z+origin[2])*.001)
      const c=this.color.setHex(colour)
      this.col.push(c.r*shade,c.g*shade,c.b*shade)
      this.uv.push(u,1-v)
      this.j.push(bone,second,0,0)
      this.w.push(1-weight,weight,0,0)
      if(i<m&&k<n){
        const a=base+(n+1)*i+k,b=a+n+1
        this.index.push(a,a+1,b,b,a+1,b+1)
      }
    }
  }
  // [elevation, half width, half depth, forward, sideways, value, dye,
  //  secondary joint, weight]. Small asymmetric creases break the highlights.
  loft(bone,base,rows,segments=12,fabric=-1,fold=0){
    const n=Math.max(5,Math.round(segments*[.385,.64,1][this.level]))
    this.grid(n,rows.length-1,bone,(u,v,k,i)=>{
      const [y,rx,rz,z=0,x=0,value=1,col=base,other=bone,weight=0]=rows[i]
      const a=(u-.5)*tau
      const wrinkle=fold*(.46*cos(4*a+i*.85)+.32*sin(a*7-i*.23)+.22*cos(3*a-i*.98))
      const q=wrinkle*Math.min(rx,rz,16)/16
      const shade=value*(1+wrinkle*.025)
      return [x+sin(a)*(rx+q),y+q*.69,z+cos(a)*(rz+q),col,shade,
        fabric<0?.982:fabric*.25+.008+.223*u,fabric<0?.971:.755+.183*(1-v),other,weight]
    })
  }
  oval(bone,colour,x,y,z,dx,dy,dz,n=10){
    const rows=[],steps=this.level===2?7:4
    for(let i=0;i<=steps;i++){
      const a=PI*(i/steps-.5)
      rows.push([y+dy*sin(a),dx*cos(a),dz*cos(a),z,x,.79+.21*sin(a)])
    }
    this.loft(bone,colour,rows,n)
  }
  panel(bone,colour,a,b,c,d,shade=1){
    this.grid(1,1,bone,(u,v)=>[...(v?(u?d:c):(u?b:a)),colour,shade])
  }
  finish(){
    const geo=new T.BufferGeometry()
    const attr=(name,arr,size)=>geo.setAttribute(name,new T.Float32BufferAttribute(arr,size))
    attr('position',this.pos,3)
    attr('color',this.col,3)
    attr('uv',this.uv,2)
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.j,4))
    attr('skinWeight',this.w,4)
    geo.setIndex(this.index)
    geo.computeVertexNormals()
    return geo
  }
}

// Two cylindrical head profiles and colour maps derived from CC0 Grab3D
// meshes. Sample the same nose, cheek and jaw silhouettes at every LOD.
function face(b,k,profiles){
  const {lady,hat,hair,headgear}=k
  const nx=[10,20,40][b.level],ny=[8,16,24][b.level]
  const shade=headgear!=='none'
  const top=238
  b.grid(nx,ny,2,(u,v,i,j)=>{
    const angle=(u-.5)*tau
    const radius=profiles[Number(lady)*3920+j*(48/ny)*80+(i%nx)*(80/nx)]/1.86
    const y=267*v
    const back=-41*clamp((y-188)*.014)
    const widen=1+.075*sin(v*PI*2)
    const x=radius*sin(angle)*k.faceWide*widen
    const z=radius*cos(angle)*(Math.abs(angle)<.35?k.nose:1)+back
    const shadow=.51+.49*clamp((y-32)/52)
    const visor=shade?1-.53*clamp((y-124)/57):1
    return [x,y,z,k.face,k.shade*visor*shadow,.007+.986*u,(384*Number(lady)+1+382*(1-v))/1024]
  })
  if(k.stache&&b.level>0){
    for(const s of [-1,1]){
      b.oval(2,hair,17*s,93,99*k.nose,21,6,6)
      b.oval(2,hair,32*s,89,95*k.nose,9,7,5)
    }
  }
  if(k.glasses&&b.level){
    for(const s of [-1,1]){
      b.oval(2,0x171719,38*s,146,91*k.nose,36,22,10)
      b.oval(2,0x40525c,38*s,149,95*k.nose,33,16,9)
      b.oval(2,leather,70*s,147,47,5,4,36)
    }
    b.oval(2,leather,0,149,103,10,3.8,4)
  }
  if(lady&&headgear!=='hood'){
    b.oval(2,hair,0,137,-91,71,81,62,12)
    if(b.level>0)b.oval(2,hair,0,80,-107,45,77,39,12)
  }
  if(headgear==='none')return
  if(headgear==='fur'){
    b.loft(2,hat,[[163,92,110,-9,0,.45],[168,112,130,-9,0,.8],[190,119,137,-10],[229,116,132,-14,0,.97],
      [266,104,117,-20,0,.92],[287,75,85,-24,0,.8],[283,4,4,-24,0,.6]],24,1,8.5)
    return
  }
  const wool=headgear==='wool',hood=headgear==='hood'
  const dye=hood?k.jacket:hat
  if(hood){
    b.loft(2,dye,[[-26,130,103,-42],[46,115,96,-45],[164,103,93,-49],
      [222,94,83,-49],[260,67,70,-40],[279,4,4,-35]],19,0,3.1)
  }
  b.loft(2,dye,[[169,84,104,-9,0,.5],[172,101,119,-8,0,.64],[185,102,121,-8],
    [wool?202:193,101,120,-8,0,.87],[204,97,115,-8,0,.63],[top,86,103,-11],
    [265,59,80,-19],[wool?283:274,4,3,-23]],20,wool?1:0,1.5)
  if(wool&&k.stripe)b.loft(2,k.accent,[[188,104,123,-8],[197,103,123,-8]],18)
  if(!wool){
    b.grid(b.level?16:6,2,2,(u,t)=>{
      const a=(u-.5)*2.65
      return [(100+11*t)*sin(a),178-24*sin(a)**2-7*t,(102+56*t)*cos(a)-8,dye,.61+.39*t]
    })
  }
}

// Turn the plain rows of a jacket into a padded one: longer, fuller at the
// waist, and stitched across every hand's breadth if it is quilted.
function padded(rows,k){
  const at=y=>{
    let i=1
    while(i<rows.length-1&&rows[i][0]<y)i++
    const a=rows[i-1],c=rows[i],t=clamp((y-a[0])/(c[0]-a[0]))
    return [0,1,2,3,4,5,6,7,8].map(n=>n===6?(t<.5?a:c)[n]??k.jacket:n===7?c[7]??1:mix(a[n]??(n===5?1:0),c[n]??(n===5?1:0),t))
  }
  const [hem]=rows,wide=rows[2],out=[[-126,hem[1],hem[2],1,0,.27],[-125,wide[1]*1.02,wide[2]*1.05,0,0,.5]]
  const step=66,seam=k.quilt?[[0,-5,.62],[.16,5,.93],[.5,11,1.03],[.84,5,.9]]:[[0,2,.97],[.5,6,1]]
  for(let y=-118;y<548;y+=step)for(const [part,puff,shade] of seam){
    const h=y+part*step
    if(h>560)break
    const r=at(Math.max(6,h)),fill=1-clamp((h-500)/50)
    // The waistband and the tuck above it are filled out.
    const waist=h<340?clamp((340-h)/70)*13:0
    out.push([h,r[1]+(puff+waist)*fill,r[2]+(puff+waist)*fill,r[3],r[4],mix(r[5],shade,h<330?.94:.6),
      r[6],r[7],h<70?0:r[8]])
  }
  return [...out,...rows.slice(-2)]
}
function jacket(b,k){
  const {jacket,knit,accent,pattern,marshal}=k
  const size=k.size
  const r=knit?167:177
  const chest=k.lady?1.072:1
  const sash=marshal?ivory:jacket
  const rows=[
    [-7,121,84,1,0,.27],[-6,r+24,143,0,0,.49],[4,r+25,144,0,0,.75],
    [12,r+25,146,0,0,.74],[16,r+25,146,2,0,.5],[21,r+27,147,4],
    [38,r+26,149,5,0,.83],[56,r+16,137,3,0,.76],[79,r+18,146,3,0,.94,jacket,1,.04],
    [104,r+8,137,1,0,.72,jacket,1,.08],[122,r+9,137,1,0,.91,jacket,1,.11],
    [151,r+2,127,0,0,.95,jacket,1,.23],[224,r-2,130,0,0,1,jacket,1,.51],
    [302,r+10,134,3,0,.83,jacket,1,.84],[328,r+15,141*chest,5,0,.92,jacket,1,.96],
    [380,194,139*chest,7,0,1,jacket,1,1],[408,199,136*chest,3,0,.92,sash,1,1],
    [454,211,124,-1,0,.96,sash,1,1],[478,215,119,-4,0,1,jacket,1,1],
    [512,196,105,-6,0,1,jacket,1,1],[539,159,93,-9,0,.95,jacket,1,1],
    [570,104,79,-5,0,.62,jacket,1,1],[575,71,68,-3,0,.46,jacket,1,1]
  ].map(([y,x,z,...other])=>[y,x*size,z*Math.sqrt(size),...other])
  if(k.winter)rows.splice(0,rows.length,...padded(rows,k))
  const h=size**.67
  b.loft(0,k.trousers,[[-103,46*h,59*h,-18,0,.24],[-93,106*h,89*h,-12,0,.33],
    [-69,153*h,115*h,-11,0,.48],[-33,174*h,123*h,-9,0,.56],[19,177*h,123*h,-12,0,.41],
    [72,158*h,115*h,-8,0,.32],[84,71*h,58*h,-7,0,.21]],18,2,4.7)
  b.loft(0,jacket,rows,22,pattern,knit?3.7:k.winter?3.1:6.3)
  b.loft(1,k.skin,[[237,70,69,-4,0,.48],[275,58,66,2,0,.61],[340,57,58,9,0,.67]],14)
  const collar=k.scarf?accent:knit?jacket:k.hat
  b.loft(1,collar,[[234,98,93,13,0,.4],[245,106,99,16,0,.7],
    [258,101,94,18],[268,99,96,18,0,.67],[277,99,89,21],
    [k.scarf?314:284,89,83,18],[k.scarf?317:287,64,62,18,0,.44]],18,1,4.2)
  if(b.level>0&&!knit){
    b.grid(3,rows.length-2,0,(u,v,i,j)=>{
      const [y,,rz,z,,shade=1,,joint,wt]=rows[j+1]
      return [(u-.5)*18,y,z+rz+6-3*Math.abs(u-.5),i===1?leather:accent,
        shade*.9,.982,.971,joint,wt]
    })
    for(const s of [-1,1]){
      const x=s*93*size
      b.panel(1,sash,[x-47,99,121],[x+47,99,121],[x-47,134,124],[x+47,134,124],.68)
      b.panel(1,jacket,[x-52,109,122],[x+52,109,122],[x-52,144,122],[x+52,144,122],1.03)
      if(b.level>1)b.oval(1,leather,x,117,131,5,5,4,7)
      if(roleHasStraps(k)){
        b.panel(1,leather,[4*s,10,159],[25*s,10,159],[95*s,268,98],[77*s,269,101],.68)
      }
    }
  }
}
function roleHasStraps(k){return k.role==='camera'||k.belt}

function arm(b,k,s,n){
  const j=k.jacket,r=k.knit?54:k.winter?71:63,size=Math.sqrt(k.size)*(k.knit?.84:.915)
  const band=k.stripe?ivory:j
  const sleeve=[
    [-582,32,31,0,0,.45,k.hat,n+1,1],[-567,46,43,0,0,.79,k.hat,n+1,1],
    [-529,45,46,0,0,.8,k.hat,n+1,1],[-524,55,54,0,0,.48,j,n+1,1],
    [-499,r,61,0,0,.91,j,n+1,1],[-471,r-4,56,0,0,.74,j,n+1,1],
    [-443,r+4,65,0,0,.96,j,n+1,1],[-381,r+9,68,0,0,.96,j,n+1,1],
    [-340,r+5,64,0,0,.87,j,n+1,.89],[-314,r+4,61,-6,0,.73,j,n+1,.69],
    [-301,r+6,68,-10,0,.89,j,n+1,.48],[-283,r-1,65,-5,0,.7,j,n+1,.22],
    [-253,r+8,69,-1,0,.95,j,n+1,.05],[-176,r+14,73],
    [-138,r+15,71,0,0,.8,band],[-106,r+20,77,0,0,.96,band],
    [-96,r+17,74],[-68,r+17,84],[-29,r+15,80],[4,r+11,76],
    [28,r-4,63],[41,39,39],[51,0,0]
  ].map(([y,x,z,forward=0,side=0,...rest])=>[y,x*size,z*size,forward,side+s*clamp((y+290)/240)*4,...rest])
  b.loft(n,j,sleeve,14,k.pattern,5.1)
  const hand=n+2,palm=k.gloves??(k.scarf?k.boots:k.skin)
  b.loft(hand,palm,[[-133,11,15,12],[ -108,25,36,9],[-78,26,43,5],
    [-43,24,44,5],[-10,27,34],[13,28,30]],12)
  b.oval(hand,palm,-24*s,-61,34,15,41,21,8)
  if(b.level===2){
    for(let i=0;i<4;i++)b.oval(hand,palm,-11*s,-114+Math.abs(i-2)*5,(i-1.5)*18,14,39,10.6,7)
  }else b.oval(hand,palm,-11*s,-112,2,18,37,35,7)
}

function leg(b,k,s,n){
  const jeans=k.trousers,m=n+1,r=k.size**.67
  const rows=[
    [-839,55,62,5,0,.35,jeans,m,1],[-833,69,82,5,0,.74,jeans,m,1],
    [-811,65,80,2,0,.96,jeans,m,1],[-788,58,72,2,0,.59,jeans,m,1],
    [-778,63,76,0,0,.88,jeans,m,1],[-745,58,69,-1,0,.92,jeans,m,1],
    [-673,61,72,-5,0,.94,jeans,m,1],[-564,69,82,-13,0,.91,jeans,m,1],
    [-501,69,79,-4,0,.82,jeans,m,1],[-474,68,71,2,0,.65,jeans,m,.82],
    [-454,71,78,6,0,1,jeans,m,.68],[-437,70,79,9,0,.96,jeans,m,.5],
    [-420,76,78,6,0,.71,jeans,m,.27],[-397,72,83,4,0,.85,jeans,m,.1],
    [-343,75,84,8],[-264,86,99,10],[-156,96,116,7],
    [-92,99,129,-1,0,.61,jeans,0,.16],[-42,100,124,-4,0,.4,jeans,0,.52],
    [16,97,111,-6,0,.38,jeans,0,.82],[42,78,88,-8,0,.2,jeans,0,1]
  ].map(([y,x,z,forward=0,side=0,...rest])=>[y,x*r,z*r,forward,side-s*clamp((y+211)/160)*17,...rest])
  b.loft(n,jeans,rows,15,2,5.6)
  const upper=k.boots
  b.loft(n+2,upper,[[-87,1,1,66,0,.11,dark],[-85,52,124,61,0,.28,dark],
    [-80,57,139,66,0,.54,dark],[-64,58,141,66,0,.69,dark],[-59,57,141,66,0,.75,k.knit?ivory:upper],
    [-54,56,138,64],[-36,55,137,65],[-21,52,123,53],[-13,50,82,12],[32,51,69,0],[84,50,63,-4]],16)
  if(b.level===2){
    for(let i=0;i<4;i++)b.oval(n+2,0x645646,0,-12+i*7,136-i*17,37-i*2.7,3.7,6,7)
  }
}

function equipment(b,k){
  if(k.role==='camera'){
    b.loft(15,dark,[[-47,1,1],[-45,88,41],[-38,88,43,0,0,.9,0x939088],
      [-33,88,43],[34,88,43],[37,88,43,0,0,.9,0xbbbbac],[46,86,42,0,0,.7,0xb7b5af],[47,0,0]],14)
    b.oval(15,dark,0,46,-7,31,16,24,8)
    b.loft(15,dark,[[50,12,10],[79,14,12],[80,40,22],[113,40,22],[115,1,1]],8)
    b.oval(15,0xccc6a9,0,97,20,34,13,5,8)
    const rings=[[27,32,dark],[39,36,dark],[51,36,0xa69d84],[55,38,dark],
      [86,38,dark],[91,41,0x403836],[102,41,dark],[105,35,dark],[101,32,0x3e5363],[103,0,0x0c1421]]
    b.grid(b.level===2?18:10,rings.length-1,15,(u,v,i,j)=>{
      const [z,r,color]=rings[j]
      return [cos(u*tau)*r,sin(u*tau)*r,z,color]
    })
  }
  if(k.marshal){
    b.panel(15,leather,[-94,-117,0],[94,-117,0],[-94,117,0],[94,117,0])
    b.panel(15,ivory,[-84,-109,-3],[84,-109,-3],[-84,102,-3],[84,102,-3])
    b.panel(15,0x8c8276,[-40,89,-6],[40,89,-6],[-40,119,-6],[40,119,-6])
    b.panel(15,0xc9aa79,[-79,-3,2],[79,-3,2],[-79,9,2],[79,9,2])
  }
}

// Flakes stay where the cloth faces the sky: on hats, shoulders and arms.
function dustWithSnow(geo){
  const {position:p,normal:n,color:c,uv,skinIndex:j}=geo.attributes
  for(let i=0;i<p.count;i++){
    const bone=j.getX(i),head=bone===2
    // Never on a face, and not on hands and legs that keep moving.
    if(uv.getY(i)>.25||!(head||bone<=1||bone===3||bone===9))continue
    const x=p.getX(i),z=p.getZ(i),speck=.5+.5*sin(x*91+z*47)*sin(z*113-x*38)
    const cover=clamp((n.getY(i)-.42)*1.9)*(.34+.5*speck)*(head?1:.8)
    if(cover<=0)continue
    c.setXYZ(i,mix(c.getX(i),.80,cover),mix(c.getY(i),.84,cover),mix(c.getZ(i),.9,cover))
  }
}

export function tailoredMesh(kit,profiles,level){
  const b=new Cloth(level)
  jacket(b,kit)
  face(b,kit,profiles)
  for(const s of [-1,1]){
    const n=s<0?3:9
    arm(b,kit,s,n)
    leg(b,kit,s,n+3)
  }
  equipment(b,kit)
  const mesh=b.finish()
  if(kit.winter)dustWithSnow(mesh)
  return mesh
}
