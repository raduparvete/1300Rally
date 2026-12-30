import * as T from 'three'
import {canvas,color,geometry,point,random,TAU} from './core.js'
import {reflectionLayer} from './probe.js'
import {receiveLamps} from './lamps.js'
import {industrialRanges} from './industrialRanges.js'

const V=T.Vector3
const atSite=p=>(x,y,z)=>new V(p.x+p.u*x-p.v*z,p.y+y,p.z+p.v*x+p.u*z)

// Old steel sash glazing. Each pane has its own reflectance, grime
// and occasional dark replacement glass. Mullions cover the cut edges.
function windows(){
  if(!globalThis.document?.createElement)return null
  const r=random(39143)
  return canvas(1024,512,c=>{
    c.fillStyle='#252a2b'
    c.fillRect(0,0,1024,512)
    for(let i=0;i<16;i++)for(let j=0;j<6;j++){
      const x=i*64,y=j*85.36,k=r(),l=r()
      const tint=c.createLinearGradient(x,y,x+13,y+87)
      tint.addColorStop(0,k<.054?'#222627':l<.17?'#b0a78b':'#9aafb3')
      tint.addColorStop(.79,k<.054?'#191b1d':l<.17?'#5e5746':'#445255')
      tint.addColorStop(1,'#25272a')
      c.fillStyle=tint
      c.globalAlpha=.42+.42*r()
      c.fillRect(x+2,y+2,60,81)
      for(let f=0;f<18;f++){
        c.fillStyle=r()<.5?'#b0a894':'#272219'
        c.globalAlpha=r()**3*.25
        c.fillRect(x+2+r()*57,y+2,.5+3*r(),15+r()*65)
      }
      c.globalAlpha=.73
      c.fillStyle='#9e9179'
      c.fillRect(x+1.5,y,1.28,85)
      c.fillRect(x,y+81,64,1.6)
    }
    c.globalAlpha=1
  })
}

function stencils(w){
  if(!globalThis.document?.createElement)return null
  const r=random(9927)
  return canvas(1024,1024,c=>{
    const titles=w.gravel?
      [w.track.sign.toLocaleUpperCase('ro-RO'),'SONDA 12','DEPOU 3','PETROL','14','27','23','18']:
      ['BRAȘOV','UZINA 13','HALA 5','MONTAJ','04','08','16','22']
    for(const [i,t] of titles.entries()){
      const y=i*128
      c.fillStyle=i===0?'#ab2a19':i===1?'#e7dbc8':i<4?'#25445a':'#d5c9ad'
      c.fillRect(0,y,1024,128)
      c.fillStyle=i===1||i>=4?'#272725':'#fff8e4'
      c.save()
      c.font='400 112px "Archivo Black", Arial'
      c.translate(512,y+104)
      const size=c.measureText(t)
      c.scale(890/size.width,81/(size.actualBoundingBoxAscent||84))
      c.textAlign='center'
      c.fillText(t,0,0)
      c.restore()
    }
    for(let i=0;i<23900;i++){
      c.globalAlpha=.28*r()
      c.fillStyle=r()<.74?'#3b2b1f':'#eecfae'
      c.fillRect(r()*1024,r()*1024,.72+r()**4*12,.3+r()**6*18)
    }
    c.globalAlpha=1
  },false)
}

// Batch the long, weathered wall and vessel panels by finish. All the
// open steel framing shares the existing shadow-casting Details buckets.
function finishes(w){
  const batches=new Map()
  function panel(name,a,b,c,d,tint,x=1,y=1,u=0,v=0){
    if(!batches.has(name))batches.set(name,{pos:[],col:[],uv:[],idx:[]})
    const {pos,col,uv,idx}=batches.get(name),k=pos.length/3
    const t=tint.isColor?tint:color(tint)
    for(const p of [a,b,c,d]){pos.push(...p);col.push(...t)}
    uv.push(u,v,u+x,v,u+x,v+y,u,v+y)
    idx.push(k,k+1,k+2,k,k+2,k+3)
  }
  function finish(){
    const sources={
      plaster:['/ground/white_plaster_rough_01_diff.ktx2'],
      steel:['/ground/rusty_metal_04_diff.ktx2'],
      concrete:['/ground/concrete_layers_diff.ktx2','/ground/concrete_layers_nor_gl.ktx2'],
      slate:['/ground/roof_slates_02_diff.ktx2']
    }
    for(const [name,{pos,col,uv,idx}] of batches){
      const [base,normal]=sources[name]||[]
      const glass=name==='panes'
      const map=glass?windows():name==='type'?stencils(w):w.texture(base)
      const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,vertexColors:true,
        roughness:glass?.23:name==='steel'?.59:.91,metalness:glass?.38:name==='steel'?.31:0,
        envMapIntensity:glass?.78:.32})
      if(normal){
        mat.normalMap=w.texture(normal,true)
        mat.normalScale.setScalar(.54)
      }
      mat.onBeforeCompile=shader=>receiveLamps(shader,w,.71)
      const mesh=new T.Mesh(geometry(pos,idx,col,uv),mat)
      mesh.name='Works • '+name
      mesh.castShadow=!glass&&name!=='type'
      mesh.receiveShadow=true
      mesh.layers.enable(reflectionLayer)
      industrialRanges(mesh)
      w.put(mesh,525,true)
    }
  }
  return {panel,finish}
}

function workshop(w,p,panel,index){
  const {details:m}=w,at=atSite(p),{h,bearing:a}=p,X=p.width/2,Z=p.depth/2
  const office=p.kind==='office',factory=p.kind==='hall',paint=office?0xe1dfd1:w.gravel?0xddcfad:0xc2b1a1
  const r=random(index*37+903)
  const bay=office?3.7:factory?5.9:4.7
  w.course.box(at(0,-.8,0),2*X,2*Z,h+.8,a,'concrete')
  for(const axis of [0,1])for(const side of [-1,1]){
    const width=axis?Z:X
    const face=(x,y,d=0)=>axis?at(side*(X+d),y,-x*side):at(side*x,y,side*(Z+d))
    const stripe=(name,l,b,r,t,d,tint,u,v,du=0,dv=0)=>
      panel(name,face(l,b,d),face(r,b,d),face(r,t,d),face(l,t,d),tint,u,v,du,dv)
    const detail=(l,y,d,width,height,depth,hex)=>m.box(face(l,y,d),width,height,depth,a+axis*Math.PI*.5,hex)
    const count=Math.ceil(width*2/bay),section=2*width/count
    stripe('concrete',-width,-1,width,1.15,0,0xb1a59a,width*.48,.6)
    stripe('plaster',-width,1.15,width,h,0,paint,width*.55,h*.29)
    detail(0,h,.04,width*2+.17,.197,.26,0x535553)
    detail(0,1.11,.03,width*2+.05,.14,.12,0x585447)
    const floors=office?Math.floor(h/3.6):1
    for(let i=0;i<count;i++){
      const x=-width+i*section,center=x+section*.5
      detail(x,h*.5,.014,.21,h,.17,office?0x9a9689:0x858073)
      if(!office&&i%5===1){
        const height=Math.min(5.1,h-.47)
        const tint=r()<.53?0x5c786f:0x515e6b
        const span=section-.69
        detail(center,height*.5,.03,span,height,.089,tint)
        for(let l=0;l<=10;l++)detail(center+span*(l/10-.5),height*.5,.093,.041,height,.047,l===5?0x303c41:0x4a5353)
        detail(center,height+.11,.39,section-.15,.146,.98,0x585651)
        stripe('type',center-.63,height-.89,center+.63,height-.21,.147,0xdedbc8,.98,.117,.01,.004+.125*(i%4))
        continue
      }
      const pane=section-.63
      for(let j=0;j<floors;j++){
        const top=office?j*h/floors+h/floors-.61:h-.64
        const bottom=office?top-1.76:Math.max(1.71,h*.308)
        stripe('panes',center-pane*.5,bottom,center+pane*.5,top,.048,color(0xe4e4e0,.57+.47*r()),
          office?.25:.5,office?.5:1,Math.floor(r()*8)/16,0)
        detail(center,bottom,.112,pane+.23,.116,.23,0x736e65)
        if(!office)detail(center,(top+bottom)*.5,.072,pane,.073,.064,0x434847)
      }
      if(i%4===0)detail(x+.26,h*.5,.096,.105,h,.13,0x514b41)
    }
    if(office||!axis){
      const reach=Math.min(width*.87,5.8),lift=h+(office?1.14:.96)
      for(const post of [-1,1])detail(post*reach*.84,lift-.43,-.18,.143,1.6,.105,0x303233)
      detail(0,lift,-.14,reach*2+.12,1.44,.115,0x3e4543)
      const row=office?(side===1?0:1):2+index%2
      stripe('type',-reach,lift-.66,reach,lift+.66,-.074,0xf2f2eb,.99,.118,.005,.879-row*.125)
    }
  }
  // Northlight bays alternate shallow slate slopes and glazed verticals.
  const count=factory?Math.ceil(2*Z/7.7):1,step=2*Z/count
  for(let i=0;i<count;i++){
    const z=-Z+step*i,rise=factory?1.69:.24
    panel('slate',at(-X-.25,h,z+step),at(X+.25,h,z+step),at(X+.25,h+rise,z),at(-X-.25,h+rise,z),
      0x9b9d9e,X*.41,step*.23)
    panel(factory?'panes':'concrete',at(X,h,z),at(-X,h,z),at(-X,h+rise,z),at(X,h+rise,z),0xbfc4c1,X*.207,.32)
    m.box(at(0,h+rise,z),2*X+.6,.126,.184,a,0x444441)
    for(const k of [-1,1])m.face(at(k*X,h,z),at(k*X,h+rise,z),at(k*X,h,z+step),null,0x82766c)
  }
  if(office){
    m.box(at(0,h+1.32,0),X,2.52,Z,a,0x938c7f)
    m.beam(at(1,h+1.9,0),at(1,h+10,0),.067,.072,0x383e42)
    for(let i=0;i<6;i++)m.box(at(1,h+9-i*.39,0),2.6-i*.2,.04,.055,a,0x393e3d)
  }
}

function vessel(w,p,panel,index){
  const {details:m}=w,at=atSite(p),R=p.width*.5
  const stack=p.kind==='stack',tower=p.kind==='cooler'
  const fuel=w.gravel&&!stack&&!tower
  const count=tower?34:22
  const profile=tower?[[3,.94],[5,.88],[10,.72],[16,.604],[21,.558],[26,.572],[32,.652]].map(([y,r])=>[y*p.h/32,r*R]):
    stack?Array.from({length:10},(_,i)=>[i?i*p.h/9:-.52,R*(.66-.032*i)]):
    [[-.56,R],...fuel?[[p.h*.76,R],[p.h*.92,R]]:[],[p.h,R],[p.h+.44,R*.272]]
  const radial=(a,h,r)=>at(Math.sin(a)*r,h,Math.cos(a)*r)
  const foot=profile[0][1]
  w.course.post(at(0,-.5,0),foot,p.h+.5,'concrete')
  for(let i=0;i<count;i++){
    const a=TAU*i/count,b=TAU*(i+1)/count
    if(tower){
      m.beam(radial(a,0,R),radial(b,profile[0][0],foot),.37,.47,0x837d71)
      m.beam(radial(b,0,R),radial(a,profile[0][0],foot),.37,.47,0x837d71)
      m.face(radial(a,-.2,foot*.85),radial(b,-.2,foot*.85),radial(b,4,foot*.85),radial(a,4,foot*.85),0x212526)
    }
    for(let j=1;j<profile.length;j++){
      const [y0,r0]=profile[j-1],[y1,r1]=profile[j]
      const paint=stack&&j>3&&j%2||fuel&&j===2?0xa73d27:tower?0xd4cdc1:stack?0xddd4c6:0xd9cfaf
      const repeats=Math.round(R*TAU/5)/count
      panel('concrete',radial(a,y0,r0),radial(b,y0,r0),radial(b,y1,r1),radial(a,y1,r1),
        color(paint,1.33-.081*(i%3)),repeats,(y1-y0)*.24,i*repeats,y0*.24)
      if(!tower||j===profile.length-1)
        m.beam(radial(a,y1,r1),radial(b,y1,r1),tower?.36:.119,tower?.57:.126,0x6a6860)
    }
    const [y,r]=profile.at(-1)
    m.face(at(0,y-.31,0),radial(a,y,r),radial(b,y,r),null,0x242a2c)
    if(!tower&&!stack){
      for(const h of [.31,p.h*.42,p.h-.29,p.h+.84])
        m.beam(radial(a,h,R*1.005),radial(b,h,R*1.005),.071,.095,h>p.h?0xc39539:0x6c6458)
      if(i%2===0)m.beam(radial(a,p.h,R),radial(a,p.h+.83,R),.048,.052,0xb58a36)
    }
  }
  if(stack||tower)return
  for(const k of [-1,1])m.beam(at(k*.37,0,R+.09),at(k*.37,p.h+.92,R+.09),.061,.063,0x77633a)
  for(let y=.36;y<p.h+.9;y+=.32)m.beam(at(-.37,y,R+.09),at(.37,y,R+.09),.043,.044,0x524e42)
  for(const k of [-1,1]){
    const d=k*(R+.067),label=(y,z)=>at(d,y,z*k)
    const lo=p.h*.35,hi=lo+(fuel?1.32:2.5),row=fuel?.504:.004+.125*(index%4)
    panel('type',label(lo,1.6),label(lo,-1.6),label(hi,-1.6),label(hi,1.6),0xddd8c9,.98,.117,.01,row)
  }
}

// Two pipe racks bridge the old assembly yards. The long crossing is
// visible through the start arch. The second catches the descending cars
// between the last hairpin and the fast sweeper.
function pipeRack(w,panel,s){
  const {details:m,track}=w,frame=track.sample(s)
  const at=(d,h,z=0)=>point({...frame,bank:0,slope:0},d,h,z)
  const span=s<100?16:18,reach=track.width/2+3.44
  for(const k of [-1,1]){
    const x=k*reach,foot=at(x,0)
    foot.y=w.ground(foot.x,foot.z)
    w.course.box(foot,.738,2.38,6.53,frame.heading,'steel')
    for(const z of [-1,1]){
      m.box(at(x,foot.y-frame.y+.38,z),.75,1.08,.72,frame.heading,0x6a6b63)
      m.beam(at(x,.19,z),at(x,6.31,z),.219,.205,0x524f45)
      m.beam(at(x,3.98,z),at(x-k*1.52,5.69,z),.128,.134,0x60645a)
      for(let j=0;j<4;j++)m.box(at(x,1.02+j*.306,z),.268,.3,.251,frame.heading,j%2?0x35312c:0xe9b33a)
    }
    for(let i=0;i<3;i++)m.beam(at(x,1+i*1.55,i%2?1:-1),at(x,2.55+i*1.55,i%2?-1:1),.124,.106,0x524f4c)
    for(const y of [5.66,6.9])m.beam(at(-span,y,k),at(span,y,k),.155,.185,0x6f5043)
    for(let i=0;i<22;i++){
      const x=span*(i/11-1),z=i%2?6.88:5.66
      m.beam(at(x,z,k),at(x+span/11,12.54-z,k),.102,.098,0x685548)
      if(i%2===0)m.beam(at(x,5.72,-1),at(x,5.72,1),.143,.136,0x49453f)
    }
    const r=k===1?.36:.29
    const circle=(d,a)=>at(d,5.81+r+Math.cos(a)*r,k*.446+Math.sin(a)*r)
    for(let i=0;i<14;i++){
      const a=i/14*TAU,b=(i+1)/14*TAU
      panel('steel',circle(-span,b),circle(span,b),circle(span,a),circle(-span,a),
        k===1?0xffdda7:0xe1e4dc,span*.38,1/14,0,i/14)
    }
  }
}

function powerLines(w){
  const {track,details:m}=w
  const lines=w.gravel?
    [[33,1,6],[186,-1,4],[393,1,5],[675,-1,6],[853,1,5]]:
    [[122,-1,6],[383,1,4],[517,-1,4],[739,-1,6],[916,-1,4]]
  for(const [start,side,count] of lines){
    let prev=null
    for(let j=0;j<count;j++){
      const p=track.sample(start+23.4*j)
      const q=point(p,side*(track.width*.5+4.19))
      q.y=w.ground(q.x,q.z)
      const at=(d,y)=>point({...q,heading:p.heading},d,y)
      m.beam(at(0,-.377),at(0,8.52),.223,.235,0x817e70)
      w.course.post(q,.128,8.5,'concrete')
      for(let n=0;n<3;n++)m.box(at(0,1.12+.293*n),.245,.294,.249,p.heading,n===1?0xe4ddbb:0x9d2820)
      m.beam(at(-1.33,8),at(1.33,8),.112,.153,0x433f37)
      for(const k of [-1,1])m.beam(at(0,7.29),at(k*.76,8.05),.091,.082,0x4c4940)
      const next=[]
      for(let k=0;k<3;k++){
        const x=(k-1)*1.12,y=k===1?8.7:8.29
        m.box(at(x,y-.162),.131,.28,.126,p.heading,0x696b5d)
        m.box(at(x,y-.047),.195,.078,.186,p.heading,0x4a5348)
        next.push(at(x,y))
        if(prev){
          const cable=[]
          for(let n=0;n<=12;n++){
            const t=n/12,a=prev[k].clone().lerp(next[k],t)
            a.y-=t*(1-t)*(3.1+.32*k)
            cable.push(a)
          }
          w.cables?.run(cable,.021)
        }
      }
      prev=next
    }
  }
}

export function makeWorks(w){
  const {panel,finish}=finishes(w)
  if(!w.gravel){
    pipeRack(w,panel,45)
    pipeRack(w,panel,682)
  }
  powerLines(w)
  for(const [i,p] of w.plots.sites.entries()){
    // Divide the long buildings into separate soft shadows. Using one
    // enclosing circle would shade both sides of the road at noon.
    const n=Math.ceil(Math.max(p.width/p.depth,p.depth/p.width))
    for(let k=0;k<n;k++){
      const t=(k+.5)/n-.5
      const q=atSite(p)(p.width>p.depth?t*p.width:0,0,p.depth>p.width?t*p.depth:0)
      const light=p.kind==='pump'||p.kind==='rig'
      w.buildings.push({x:q.x,z:q.z,r:Math.min(p.width,p.depth)*(light?.19:.45)})
    }
    if(['office','hall','shed'].includes(p.kind))workshop(w,p,panel,i)
    if(['stack','cooler','tank'].includes(p.kind))vessel(w,p,panel,i)
  }
  finish()
}
