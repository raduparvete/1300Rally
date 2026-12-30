import * as T from 'three'
import {point,geometry,random,smooth} from './core.js'
import {reflectionLayer} from './probe.js'
import {receiveLamps} from './lamps.js'

// An open-sided snow shed. The slab climbs with the road, pitches toward
// the valley and bears on tapered piers. The sweep of the wall stays outside
// the verge collision line, even at the expansion joints.
export function makeGallery(w){
  const {track,details:m}=w
  const [start,end]=track.gallery
  const rand=random(7429),pos=[],idx=[],col=[],uv=[]
  const P=(s,x,y)=>point(track.sample(s),x,y)
  const roof=x=>5.26+x*.062
  const bays=Math.round((end-start)/6)
  const span=(end-start)/bays
  const box=(s,x,y,width,h,depth,tint)=>m.box(P(s,x,y),width,h,depth,track.sample(s).heading,tint)
  const beam=(a,b,d,h,tint)=>m.beam(P(...a),P(...b),d,h,tint)
  const face=(a,b,c,d,light=1,tone=[.99,1.04,1.11])=>{
    const A=P(...a),B=P(...b),C=P(...c),D=P(...d)
    const start=pos.length/3,scale=.215+rand()*.054
    const du=B.distanceTo(A)*scale,dv=D.distanceTo(A)*scale
    const u=rand(),v=rand()
    for(const [i,p] of [A,B,C,D].entries()){
      const l=(typeof light==='number'?light:light[i])*(.91+.14*rand())
      col.push(l*tone[0],l*tone[1],l*tone[2])
      pos.push(p.x,p.y,p.z)
    }
    uv.push(u,v,u+du,v,u+du,v+dv,u,v+dv)
    idx.push(start,start+1,start+2,start,start+2,start+3)
  }
  // Loft a cross section over an arbitrary length of rising road.
  const profile=(a,b,shape,lights,ends=true)=>{
    const one=shape.map(p=>[a,...p]),two=shape.map(p=>[b,...p])
    for(let i=0;i<shape.length;i++){
      const n=(i+1)%shape.length
      face(one[i],two[i],two[n],one[n],lights[i])
    }
    if(ends){
      face(...one,.79)
      face(...two,.75)
    }
  }
  const gutter=0x5b5750,iron=0x3c3934,ochre=0xa4632d
  for(let i=0;i<bays;i++){
    const a=start+i*span,b=a+span
    const edge=i===0||i===bays-1
    const station=(a+b)*.5
    w.course?.box(P(station,5.775,-1),1.35,span+.02,6.6,track.sample(station).heading,'concrete')
    // Roof and concrete fascia. Vertex darkening reproduces the sky
    // occlusion from the back wall and the shadow from each deep rib.
    profile(a,b,[[-6.33,roof(-6.33)],[7.38,roof(7.38)],[7.38,roof(7.38)+.57],[-6.33,roof(-6.33)+.57]],
      [[.55,.55,.084,.084],.74,.94,.71],edge)
    profile(a,b,[[-6.34,5.34],[-6.09,5.34],[-6.09,5.65],[-6.34,5.65]],[.44,.73,1.2,.82],edge)
    // Long retaining wall with a cold joint, footings stained by seepage
    // and columns that interrupt the light from the open bays.
    const s=[a,a+.47,(a+b)*.5,b-.47,b],x=5.1
    const h=[-.58,.19,.64,2.1,4.35,roof(x)]
    const occlusion=[.087,.23,.46,.51,.29,.098]
    for(let j=0;j<4;j++)for(let k=0;k<5;k++){
      const L=(l,t)=>occlusion[t]*(.42+smooth(0,1.87,Math.min(s[l]-a,b-s[l]))*.7)*
        (1+1.23*(1-smooth(0,6,Math.min(s[l]-start,end-s[l]))))
      face([s[j+1],x,h[k]],[s[j],x,h[k]],[s[j],x,h[k+1]],[s[j+1],x,h[k+1]],
        [L(j+1,k),L(j,k),L(j,k+1),L(j+1,k+1)],k===1?[.95,1.04,.87]:undefined)
    }
    face([a,6.45,-1],[b,6.45,-1],[b,6.45,roof(6.45)],[a,6.45,roof(6.45)],.79)
    // A very low slot drain and the verge at the open side.
    profile(a,b,[[4.68,-.3],[5.16,-.3],[5.16,.135],[4.68,.125]],[.2,.2,.43,.32],edge)
    profile(a,b,[[-5.98,-1.62],[-5.29,-1.62],[-5.29,.19],[-5.98,.19]],[.2,.48,.73,.68],edge)
    beam([a,4.635,.008],[b,4.635,.008],.094,.035,0x211e1a)
    beam([a,5.097,.58],[b,5.097,.58],.012,.025,0x242322)
    for(const y of [2.83,2.95])beam([a,5.01,y],[b,5.01,y],.072,.075,rand()<.36?0x49332a:gutter)
    box(a+3,5.024,2.893,.157,.29,.062,iron)
    // Damp lines beneath the anchor sockets and old rendered repairs.
    for(let j=0;j<6;j++){
      const t=a+rand()*span,y=rand()*2.49+.43,r=.017+rand()*.088
      face([t,5.094,y],[t+r,5.094,y],[t+.71*r,5.094,4.85],[t-.029,5.094,4.85],
        [.42,.4,.14,.12],[1.09,.92,.79])
    }
    // A drain scupper in the valley fascia, and a railing on the edge.
    box(a+1.46,-6.41,5.44,.47,.12,.19,gutter)
    beam([a,-6.19,6.13],[b,-6.19,6.13],.044,.053,gutter)
    beam([a,-6.19,5.84],[b,-6.19,5.84],.033,.036,gutter)
    box(a+3,-6.19,5.86,.049,.65,.051,iron)
    if(i%3===1){
      box(a+3,4.993,2.55,.19,.34,.45,0x474944)
      box(a+3,4.884,2.55,.043,.29,.39,0x777566)
      box(a+3,4.864,2.55,.027,.093,.13,ochre)
    }
  }
  for(let i=0;i<=bays;i++){
    const s=start+i*span,endBay=i===0||i===bays
    const r=endBay?.48:.272
    w.course?.box(P(s,-5.61,-1.56),.66,r*2,6.1,track.sample(s).heading,'concrete')
    // Columns, haunches and the shadowed underside of the steel bearing.
    profile(s-r,s+r,[[-5.95,-1.56],[-5.3,-1.56],[-5.23,4.55],[-6.04,4.55]],
      [.3,[.22,.22,.52,.52],.22,.76])
    profile(s-r,s+r,[[-6.035,3.54],[-5.23,3.54],[-4.07,4.63],[-6.17,4.63]],
      [.19,.33,.31,.66])
    profile(s-r,s+r,[[4.09,5.14],[5.115,3.82],[5.115,5.56],[4.09,5.56]],
      [.16,.16,.17,.19])
    profile(s-r,s+r,[[-6.2,roof(-6.2)-.43],[5.23,roof(5.23)-.43],[5.23,roof(5.23)+.01],[-6.2,roof(-6.2)+.01]],
      [[.53,.53,.094,.094],.15,.42,.71])
    box(s,-6.19,5.89,.063,.63,.055,iron)
    box(s,5.083,1.486,.033,2.5,.053,0x2d2925)
    box(s,5.006,2.86,.173,.35,.095,gutter)
    box(s,5.036,1.09,.127,.34,.162,0x282521)
    box(s-.089,5.036,1.09,.087,.19,.032,0xd2290b)
    if(!endBay)continue
    const dir=i===0?-1:1,front=s+r*dir
    // A splayed wing wall connects the abutment to the rock face.
    const outer=front+dir*6.4
    face([outer,7.93,-1.2],[front,6.11,-1.2],[front,6.11,roof(6.11)],[outer,7.93,1.27],.78)
    face([front,5.1,-1.2],[s,5.1,-1.2],[s,5.1,roof(5.1)],[front,5.1,roof(5.1)],.54)
    face([front,6.11,roof(6.11)],[front,7.01,roof(7.01)],[outer,8.85,1.27],[outer,7.93,1.27],.91)
    face([front,5.1,-1.2],[front,7.01,-1.2],[front,7.01,roof(7.01)],[front,5.1,roof(5.1)],.66)
    face([front,5.1,roof(5.1)],[front,7.01,roof(7.01)],[s,7.01,roof(7.01)],[s,5.1,roof(5.1)],.84)
    face([front,7.01,-1.2],[outer,8.85,-1.2],[outer,8.85,1.27],[front,7.01,roof(7.01)],.8)
    face([s,6.45,-1.2],[front,7.01,-1.2],[front,7.01,roof(7.01)],[s,6.45,roof(6.45)],.8)
    for(const side of [-1,1]){
      const x=side*5.586,at=front+dir*.083
      box(at,x,1.85,.56,2.1,.056,0x181a19)
      for(let j=0;j<4;j++){
        const l=.85+j*.48
        const stripe=(dx,y)=>P(at+dir*.034,x+side*dx,y)
        m.face(stripe(-.255,l),stripe(.255,l+.324),stripe(.255,l+.538),
          stripe(-.255,l+.215),j%2?0xe1dabc:0xd9cfaf)
      }
      for(const y of [.873,2.838])box(at+.036*dir,x,y,.041,.041,.021,gutter)
    }
  }
  const map=w.texture('/ground/concrete_layers_diff.ktx2')
  const normalMap=w.texture('/ground/concrete_layers_nor_gl.ktx2',true)
  const mat=new T.MeshStandardMaterial({map,normalMap,vertexColors:true,
    normalScale:new T.Vector2(.97,.97),roughness:.82,envMapIntensity:.35,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>receiveLamps(shader,w,1.5)
  const mesh=new T.Mesh(geometry(pos,idx,col,uv),mat)
  mesh.name='DN7C • Avalanche gallery'
  mesh.castShadow=mesh.receiveShadow=true
  mesh.layers.enable(reflectionLayer)
  w.put(mesh,685)
}
