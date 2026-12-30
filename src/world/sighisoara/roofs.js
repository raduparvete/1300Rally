import {clamp,mix,noise,smooth} from '../core.js'
import {finish,shade} from './masonry.js'
import {mainAxis,outward,ranges,straighten,trim,widen} from './footprint.js'
import {within} from './town.js'

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(k=>k/l)}

// Pitch a roof over an outline. Every wall under an eave carries one plane
// that climbs inwards, and the roof is the lowest of them. Gables carry
// none, so the planes on either side meet over them in a ridge.
//   side(tag,{length}) tells what stands on each wall:
//   {party:true} for a wall shared with a neighbour.
export function planRoof(ring,eave,style,side,main=-1){
  const plan=straighten(ring),parts=ranges(plan.ring,plan.tags)
  if(style.along&&main>=0)faceStreet(parts,main)
  for(const part of parts){
    const {ring:r,tags}=part,n=r.length,axis=mainAxis(r),along=[axis.c,axis.s]
    if(part.front)Object.assign(part,{along:part.front,wide:part.deep,long:part.broad})
    else if(style.cross&&parts.length===1&&axis.long<axis.wide*1.7){
      part.along=[-axis.s,axis.c];part.wide=axis.long;part.long=axis.wide
    }else{part.along=along;part.wide=axis.wide;part.long=axis.long}
    const steep=Math.min(style.pitch,2*(style.tallest??8.5)/part.wide),rise=steep*part.wide/2
    const edges=r.map((a,i)=>{
      const b=r[(i+1)%n],[nx,nz]=outward(a,b),length=Math.hypot(b[0]-a[0],b[1]-a[1])
      const end=Math.abs(nx*part.along[0]+nz*part.along[1])>.72
      return {i,a,b,nx,nz,length,end,tag:tags[i],px:a[0],pz:a[1],...(tags[i]>=0?side(tags[i],length):{})}
    })
    const square=!edges.some(e=>!e.end&&e.tag>=0)
    edges.forEach((e,i)=>{
      const flat=k=>edges[k].nx*e.nx+edges[k].nz*e.nz>.985
      if(e.tag===-2){
        e.kind='back';e.over=.05;e.away=99
        e.plane={at:eave,slope:steep}
      }else if(e.tag<0&&!e.end&&steep*part.wide>3.6){
        // A deep wing beside the main range has a ridge of its own.
        const p=(i+n-1)%n,q=(i+1)%n
        if(flat(p)||flat(q)){e.kind='joint';e.over=style.eaves}
        else{e.kind='back';e.over=.05;e.away=99;e.plane={at:eave,slope:steep}}
      }else if(e.tag<0){
        // A cut in line with the wall beside it is the same eave carried on.
        // Any other opens into the main range, so the wing runs on under it.
        const p=(i+n-1)%n,q=(i+1)%n
        e.kind=flat(p)||flat(q)?'joint':'open'
        e.over=e.kind==='joint'?style.eaves:Math.min(part.wide/2+.3,6)
      }else if(!e.end||square){
        e.kind=e.party?'party eave':'eave'
        e.over=e.party?.03:style.eaves
        e.plane={at:eave,slope:steep}
      }else{
        const want=e.party?'gable':typeof style.ends==='function'?style.ends(e):style.ends
        e.kind=want
        e.over=e.party?.02:want==='hip'?style.eaves:style.verge??.22
        if(want==='hip')e.plane={at:eave,slope:Math.min(steep*(style.hip??1.15),3)}
        if(want==='half')e.plane={at:eave+rise*(style.half??.56),slope:steep*1.25}
      }
      if(e.plane)e.value=(x,z)=>e.plane.at-e.plane.slope*((x-e.px)*e.nx+(z-e.pz)*e.nz)
    })
    part.edges=edges
    // An odd corner can leave one slope with nothing to meet. Hip the open
    // sides there, so that no roof climbs past the ridge it should have.
    const peak=()=>Math.max(...r.map(([x,z])=>Math.min(...edges.filter(e=>e.value).map(e=>e.value(x,z)))))
    for(const pass of [e=>!e.value&&e.kind!=='joint'&&!e.end,e=>!e.value&&e.kind!=='joint']){
      if(peak()<eave+rise*1.35+.4)break
      for(const e of edges)if(pass(e)){
        e.kind=e.tag<0?'back':'hip';e.over=e.tag<0?.05:style.eaves
        e.plane={at:eave,slope:steep*1.1}
        e.value=(x,z)=>e.plane.at-e.plane.slope*((x-e.px)*e.nx+(z-e.pz)*e.nz)
      }
    }
    solve(part)
  }
  // Where a tall wing meets a lower one it ends in a gable of its own.
  for(const part of parts)for(const e of part.edges){
    if(e.kind!=='open'||!e.end)continue
    const x=(e.a[0]+e.b[0])/2+e.nx*.6,z=(e.a[1]+e.b[1])/2+e.nz*.6
    const next=parts.find(q=>q!==part&&within(q.ring,x,z))
    if(next&&next.ridge>part.ridge-.35)continue
    e.kind='gable';e.closed=true;e.over=.12
    solve(part)
  }
  return parts
}

// The faces of one range: each plane trimmed to where it lies lowest.
function solve(part){
  const {edges}=part,outline=part.outline=widen(edges)
  part.height=(x,z)=>{
    let y=Infinity
    for(const e of edges)if(e.value)y=Math.min(y,e.value(x,z))
    return y
  }
  part.faces=[]
  for(const e of edges){
    if(!e.value)continue
    let poly=outline
    for(const f of edges){
      if(f===e||!f.value||poly.length<3)continue
      const tie=f.i<e.i?1e-5:0
      poly=trim(poly,(x,z)=>e.value(x,z)-f.value(x,z)+tie,f.i)
    }
    if(poly.length<3)continue
    const l=Math.hypot(1,e.plane.slope)
    part.faces.push({edge:e,poly,normal:[e.plane.slope*e.nx/l,1/l,e.plane.slope*e.nz/l]})
  }
  part.ridge=-Infinity
  for(const f of part.faces)for(const p of f.poly)part.ridge=Math.max(part.ridge,f.edge.value(p.x,p.z))
}

// In the closed rows of the town the ridge follows the street, however deep
// the plot. Cut the front range off and let the rest stand behind it.
function faceStreet(parts,main){
  const k=parts.findIndex(p=>p.tags.includes(main))
  if(k<0)return
  const part=parts[k],i=part.tags.indexOf(main),a=part.ring[i],b=part.ring[(i+1)%part.ring.length]
  const [nx,nz]=outward(a,b),broad=Math.hypot(b[0]-a[0],b[1]-a[1])
  const inward=(x,z)=>(a[0]-x)*nx+(a[1]-z)*nz
  const depth=Math.max(...part.ring.map(p=>inward(p[0],p[1])))
  if(broad<4||depth<4)return
  const front=[-nz,nx],cut=clamp(depth*.5,7,10.5)
  if(depth<cut+3){
    if(depth<broad*1.5)Object.assign(part,{front,deep:depth,broad})
    return
  }
  const poly=part.ring.map((p,j)=>({x:p[0],z:p[1],side:part.tags[j]}))
  const near=trim(poly,(x,z)=>inward(x,z)-cut,-2),rest=trim(poly,(x,z)=>cut-inward(x,z),-1)
  if(near.length<3||rest.length<3)return
  const back=q=>({ring:q.map(p=>[p.x,p.z]),tags:q.map(p=>p.side)})
  parts.splice(k,1,{...back(near),front,deep:cut,broad},back(rest))
}

// The wall above the eaves of a gable, as [u,y] pairs from the left corner.
export function gableProfile(part,e,eave){
  const f=t=>part.height(mix(e.a[0],e.b[0],t),mix(e.a[1],e.b[1],t))
  const ts=[0,1],lines=part.edges.filter(q=>q.value).map(q=>[q.value(e.a[0],e.a[1]),q.value(e.b[0],e.b[1])])
  for(let i=0;i<lines.length;i++)for(let j=0;j<i;j++){
    const a=lines[i][0]-lines[j][0],b=lines[i][1]-lines[j][1]
    if(a*b<0){
      const t=a/(a-b)
      if(Math.abs(f(t)-mix(...lines[i],t))<.01)ts.push(t)
    }
  }
  ts.sort((a,b)=>a-b)
  const top=ts.map(t=>[t*e.length,Math.max(eave,f(t))]).filter((p,i,a)=>!i||p[0]-a[i-1][0]>.02)
  if(Math.max(...top.map(p=>p[1]))<eave+.05)return null
  return [[0,eave],[e.length,eave],...top.reverse()].filter((p,i,a)=>{
    const q=a[(i+1)%a.length]
    return Math.hypot(p[0]-q[0],p[1]-q[1])>.01
  })
}

// How much snow still lies at one place on a roof. Heat from the rooms and
// the wind along the ridge leave some of the tiles bare.
function coverOf(style,seed){
  return (x,z,sun,edge)=>{
    const patch=noise(x*.21+seed*31,z*.21+seed*17)*.68+noise(x*.61+seed*7,z*.61)*.32
    return smooth(.0,.24,patch-.5+style.snow-.24*sun*smooth(.1,1.5,edge))
  }
}

export function layRoof(o,fine,parts,style,{detail=2,seed=0,sun=[-.7,.35,.61],lift=()=>4}={}){
  const cover=coverOf(style,seed),soffit=style.soffit??0xc0a184
  for(const part of parts){
    const {edges,faces}=part
    for(const {edge:e,poly,normal} of faces){
      const c=Math.hypot(1,e.plane.slope),y=p=>e.value(p.x,p.z)
      const uv=p=>[(p.x-e.px)*-e.nz+(p.z-e.pz)*e.nx+seed*23.7,((p.x-e.px)*e.nx+(p.z-e.pz)*e.nz)*-c]
      const at=[part.faces[0].poly[0].x,part.faces[0].poly[0].z]
      // The far side of a roof needs no real thickness of snow.
      const thick=detail>1&&(e.front>0||e.street||!(e.away>17))
      const lies=thick?.34:style.snow+.16-.12*Math.max(0,dot(normal,sun))
      // Tiles learn how far below the ridge they lie.
      const glow=style.roof<=finish.tiles?poly.map(p=>(part.ridge-y(p))/20):1
      o.face(poly.map(p=>[p.x,y(p),p.z]),normal,poly.map(uv),style.roof,style.tiles,{h:8,snow:lies,glow,at})
      if(detail<1)continue
      poly.forEach((p,i)=>{
        const q=poly[(i+1)%poly.length],f=edges[p.side],l=Math.hypot(q.x-p.x,q.z-p.z)
        if(l<.05)return
        const yp=y(p),yq=y(q),skin=[[0,0],[l,0],[l,.2],[0,.2]]
        if(p.side===e.i){
          if(e.kind==='joint'||e.kind==='back'||e.party)return
          // Eaves: a board along the edge and a soffit back to the wall.
          const drop=.13
          o.face([[p.x,yp,p.z],[q.x,yq,q.z],[q.x,yq-drop,q.z],[p.x,yp-drop,p.z]],[e.nx,0,e.nz],skin,finish.planks,soffit,{h:8,at})
          const back=e.over+.02
          o.face([[p.x,yp-drop,p.z],[q.x,yq-drop,q.z],[q.x-e.nx*back,yq-drop,q.z-e.nz*back],[p.x-e.nx*back,yp-drop,p.z-e.nz*back]],
            [0,-1,0],[[0,0],[l,0],[l,back],[0,back]],finish.planks,shade(soffit,.7),{h:8,at})
        }else if(f&&!f.value&&f.kind!=='open'&&f.kind!=='joint'&&!f.party){
          // The slope of a gable: a barge board and the boards behind it.
          const drop=.17,back=f.over
          o.face([[p.x,yp+.03,p.z],[q.x,yq+.03,q.z],[q.x,yq-drop,q.z],[p.x,yp-drop,p.z]],[f.nx,0,f.nz],skin,finish.planks,soffit,{h:8,at})
          const n=unit([-normal[0],-normal[1],-normal[2]])
          o.face([[p.x,yp-drop,p.z],[q.x,yq-drop,q.z],[q.x-f.nx*back,yq-drop,q.z-f.nz*back],[p.x-f.nx*back,yp-drop,p.z-f.nz*back]],
            n,[[0,0],[l,0],[l,back],[0,back]],finish.planks,shade(soffit,.7),{h:8,at})
        }else if(detail>1&&f?.value&&f.i<e.i){
          // Half-round tiles bedded along the ridge and the hips.
          const dx=(q.x-p.x)/l,dz=(q.z-p.z)/l
          for(const s of [-1,1]){
            const w=.15,h=.09,d=.02
            fine.face([[p.x,yp+h,p.z],[q.x,yq+h,q.z],[q.x-dz*w*s,yq-d,q.z+dx*w*s],[p.x-dz*w*s,yp-d,p.z+dx*w*s]],
              unit([-dz*s*(h+d),w,dx*s*(h+d)]),[[0,0],[l,0],[l,.2],[0,.2]],style.roof,shade(style.tiles,.9),{h:8,snow:.72})
          }
        }
      })
      if(thick){
        blanket(o,e,poly,normal,cover,style,seed,sun,at)
        if(e.kind==='eave')gutter(fine,e,poly,y,style)
      }
    }
  }
}

// A blanket of snow with real thickness. It rounds over the eaves, thins
// towards the ridge and sinks below the tiles where they show. It carries the
// same measures as the tiles below, whose rows print through a thin one.
function blanket(o,e,poly,normal,cover,style,seed,sun,at){
  const ux=-e.nz,uz=e.nx,slope=e.plane.slope,deep=(style.depth??.17)*mix(.4,1,smooth(.58,.86,style.snow))
  const flat=poly.map(p=>({u:(p.x-e.px)*ux+(p.z-e.pz)*uz,v:-((p.x-e.px)*e.nx+(p.z-e.pz)*e.nz),side:p.side}))
  const v0=Math.min(...flat.map(p=>p.v)),v1=Math.max(...flat.map(p=>p.v))
  if(v1-v0<.7)return
  const reach=v=>{
    let a=Infinity,b=-Infinity
    for(let i=0;i<flat.length;i++){
      const p=flat[i],q=flat[(i+1)%flat.length]
      if(p.v>v&&q.v>v||p.v<v&&q.v<v)continue
      const t=Math.abs(q.v-p.v)<1e-6?0:(v-p.v)/(q.v-p.v)
      for(const u of Math.abs(q.v-p.v)<1e-6?[p.u,q.u]:[p.u+(q.u-p.u)*t]){a=Math.min(a,u);b=Math.max(b,u)}
    }
    return [a,b]
  }
  const [w0,w1]=reach(v0+.001),columns=Math.max(2,Math.min(26,Math.ceil((w1-w0)/1.05)))
  if(w1-w0<.8)return
  const step=.78/Math.hypot(1,slope)*1.15,rows=[]
  // [distance up the roof, share of the depth, bulge over the edge]
  for(const [v,k,out] of [[0,.02,-.005],[0,.34,.07],[0,.78,.055],[.1,1,0]])rows.push([v0+v,k,out])
  for(let v=v0+.1+step;v<v1-.28;v+=step)rows.push([v,1,0])
  rows.push([v1-.14,.8,0],[v1-.004,.42,0])
  const aspect=Math.max(0,dot(normal,sun)),grid=[],marks=[],lying=[],c=Math.hypot(1,slope)
  for(const [v,k,out] of rows){
    const [a,b]=reach(clamp(v,v0+.001,v1-.002)),row=[],mark=[],lie=[]
    for(let j=0;j<=columns;j++){
      const t=j/columns,u=mix(a,b,t),x=e.px+ux*u-e.nx*v,z=e.pz+uz*u-e.nz*v
      const edge=Math.min(v1-v,(b-a)*Math.min(t,1-t))
      const lies=cover(x,z,aspect,edge),wave=.74+.62*(noise(x*.83+seed*9,z*.83)-.5)+.3*(noise(x*2.1,z*2.1)-.5)
      const h=(deep*wave*k+.012)*lies-.05*(1-lies)
      const y=e.plane.at+slope*v,push=out*lies*(.7+.6*noise(x*1.7,z*1.7+seed))
      row.push([x+e.nx*(push+normal[1]*0),y+h*(1+.35*slope*Math.min(1,k))-(out?.02:0),z+e.nz*push])
      mark.push([u+seed*23.7,v*c])
      lie.push(Math.max(.03,(style.snow+.16)*lies*mix(.42,1,smooth(0,.9,v1-v))))
    }
    grid.push(row);marks.push(mark);lying.push(lie)
  }
  o.sheet(grid,normal,finish.quilt,style.tiles,{h:8,at,decay:style.roof===finish.tiles?1:0,snow:(i,j)=>lying[i][j],skin:(i,j)=>marks[i][j]})
}

function gutter(o,e,poly,y,style){
  const metal=style.metal??0x4a423c
  poly.forEach((p,i)=>{
    if(p.side!==e.i)return
    const q=poly[(i+1)%poly.length],l=Math.hypot(q.x-p.x,q.z-p.z)
    if(l<.6)return
    const at=(r,out,h)=>[r.x+e.nx*out,y(r)+h,r.z+e.nz*out]
    const f=(a,b,normal)=>o.face([at(p,a[0],a[1]),at(q,a[0],a[1]),at(q,b[0],b[1]),at(p,b[0],b[1])],normal,
      [[0,0],[l,0],[l,.1],[0,.1]],finish.smooth,metal,{h:8,decay:0})
    const s=Math.SQRT1_2
    f([.13,-.04],[.11,-.12],unit([e.nx*.97,-.24,e.nz*.97]))
    f([.11,-.12],[.02,-.15],unit([e.nx*.32,-.95,e.nz*.32]))
    f([.13,-.04],[.0,-.05],[0,1,0])
  })
}

export {unit}
