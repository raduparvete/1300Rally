import * as T from 'three'
import {point,random,geometry,color} from '../core.js'
import {roadHeight} from '../../surface.js'
import {masonry,stoneBatch} from '../masonry.js'
import {receiveLamps} from '../lamps.js'

// Cross-section of the crest and of both bridges, in metres from the middle
// of the road: kerb, raised walkway, solid parapet and the cornice under it.
export const profile={kerb:3.2,rise:.15,inner:4.34,outer:4.72,cornice:4.95,top:.78,cap:.88}
const bay=2.75

// What a wheel, a loose part and a falling car meet on the way across.
function deckCourse(w){
  const {course,track}=w
  if(!course)return
  const {kerb,rise,outer,cap}=profile
  for(const {from,to} of track.decks){
    // Short lengths follow the bends at the bridges and the west end.
    const walls=Math.ceil((to-from)/1.6),wall=(to-from)/walls
    for(let i=0;i<walls;i++){
      const p=track.sample(from+(i+.5)*wall)
      for(const side of [-1,1]){
        const box=course.box(point(p,side*(profile.inner+outer)/2,-.5),outer-profile.inner,wall*(1+Math.abs(p.curvature)*outer)+.06,cap+.5,p.heading,'concrete')
        box.railFace=2
      }
    }
    const n=Math.ceil((to-from)/5.5),l=(to-from)/n
    for(let i=0;i<n;i++){
      const s=from+(i+.5)*l,p=track.sample(s),grade=p.slope
      if(!track.spans.some(b=>s>b.from&&s<b.to))continue
      course.box(point(p,0,-.013-.57),outer*2,l+.02,.57,p.heading,'concrete').deckSlope=grade
      for(const side of [-1,1])
        course.box(point(p,side*(outer+kerb)/2,-.048),outer-kerb,l+.02,rise+.048,p.heading,'concrete').deckSlope=grade
    }
  }
  const over=s=>track.spans.some(b=>s>b.from-1&&s<b.to+1)
  const height=(x,z,y)=>{
    const q=w.nearest(x,z)
    if(q.d>outer||!over(q.s)||y<q.y-.4)return null
    return q.y+(q.d>kerb?rise:0)
  }
  course.deck={kerb,rise,outer,over,height}
}

// One side of a solid parapet in cast lengths, with a coping stone on top.
export function parapet(w,batch,from,to,side,{inner=profile.inner,outer=profile.outer,foot=.15,skirt=-.3,top=profile.top,cap=profile.cap,seed=1}={}){
  const rng=random(Math.round(from*7+side*3)+seed),n=Math.max(1,Math.round((to-from)/bay)),l=(to-from)/n
  const a=side*inner,b=side*outer
  for(let i=0;i<n;i++){
    const s=from+i*l,e=s+l,tone=1.22+.26*rng(),stain=.92+.24*rng()
    batch.quad([s,a,foot],[e,a,foot],[e,a,top],[s,a,top],[stain,stain,tone,tone],2.6,0xe8e4d8)
    batch.quad([s,b,skirt],[e,b,skirt],[e,b,top],[s,b,top],[stain*.8,stain*.8,tone,tone],2.6,0xe8e4d8)
    // A pier at every second joint stands a little proud of the wall.
    if(i%2===0)batch.slab(s-.2,s+.2,a-side*.045,b+side*.045,foot-.1,top,tone*1.04,2.2,0xe5e0d2)
    for(let k=0;k<2;k++){
      const u=s+k*l/2,v=u+l/2-.012
      batch.slab(u,v,a-side*.07,b+side*.08,top,cap-.012*rng(),1.5+.3*rng(),2.1,0xece8dd)
    }
    if(i%4===0)w.details.box(point(w.track.sample(s),a-side*.055,.53),.016,.12,.08,w.track.sample(s).heading,side>0?0xc8391a:0xe6e3d4)
  }
}

// The parapet of the crest: a low wall, a long slot closed with panels of
// welded mesh, and a thick coping on top. Pipes run through the slot.
const slot={low:.45,high:.75,deep:.27},panel=1.6
function crestParapet(w,batch,mesh,from,to,side){
  const {inner,outer,cap}=profile,rng=random(Math.round(from*5+side)+40),n=Math.max(1,Math.round((to-from)/3.4)),l=(to-from)/n
  const a=side*inner,b=side*outer,back=side*(inner+slot.deep),{low,high}=slot,at=d=>a+side*d
  for(let i=0;i<n;i++){
    const s=from+i*l,e=s+l-.016,tone=1.02+.3*rng(),stain=.72+.22*rng()
    batch.quad([s,a,.12],[e,a,.12],[e,a,low],[s,a,low],[stain,stain,tone,tone],2.6,0xd9d6cc)
    batch.quad([s,a,low],[e,a,low],[e,back,low],[s,back,low],.7,2.2,0xcfccc0)
    batch.quad([s,back,low],[e,back,low],[e,back,high],[s,back,high],.17,2.6,0xb9b4a6)
    batch.quad([s,a,high],[e,a,high],[e,back,high],[s,back,high],.12,2.6,0xb9b4a6)
    batch.slab(s,e,at(.13),at(.2),low+.09,low+.17,.72,2,0xc9a86a)
    batch.quad([s,b,-.3],[e,b,-.3],[e,b,high],[s,b,high],[stain*.85,stain*.85,tone,tone],2.6,0xdedacd)
    // Solid lengths between the bays, with an open joint.
    batch.slab(s,s+.17,a,b,low-.01,high,tone,2.2,0xd9d6cc);batch.slab(e-.17,e,a,b,low-.01,high,tone,2.2,0xd9d6cc)
    const shade=1.1+.34*rng(),wear=.02*rng()
    for(const [d,h,d1,h1,k] of [[-.075,high-.01,-.09,high+.05,.8],[-.09,high+.05,-.045,cap+.004-wear,1],[-.045,cap+.004-wear,.12,cap+.03-wear,1.1],[.12,cap+.03-wear,.4,cap+.012-wear,1.05],[.4,cap+.012-wear,.46,high,.85]])
      batch.quad([s,at(d),h],[e,at(d),h],[e,at(d1),h1],[s,at(d1),h1],shade*k,2.1,0xd6d3c9)
    for(const u of [s,e])batch.quad([u,at(-.09),high],[u,at(.46),high],[u,at(.4),cap],[u,at(-.05),cap],.6,2.1,0xcfccc0)
    // Two framed panels of mesh, some of them bent out of line.
    const free=l-.4,wide=Math.min(panel,free/2-.02)
    for(let k=0;k<2;k++){
      const u=s+.19+k*(free/2+.01),v=u+wide,tilt=rng()<.18?.02+.03*rng():.004*rng(),d=at(-.012),t=at(-.012-tilt),lo=low+.012,hi=high-.012,bar=.03,paint=1.75+.35*rng()
      const strip=(p,q,h0,h1,x)=>batch.quad([p,h0<.5?d:x,h0],[q,h0<.5?d:x,h0],[q,h1>.7?t:x,h1],[p,h1>.7?t:x,h1],paint,1.2,0xeceeea)
      strip(u,v,lo,lo+bar,d);strip(u,v,hi-bar,hi,t);strip(u,u+bar,lo,hi,d);strip(v-bar,v,lo,hi,d)
      mesh.quad([u,at(-.008),lo],[v,at(-.008),lo],[v,at(-.008-tilt),hi],[u,at(-.008-tilt),hi],1,1,0xffffff)
    }
  }
}
// Wires of 5 mm every 5 cm, drawn into the transparency of one small tile.
function wireMesh(w){
  const n=64,data=new Uint8Array(n*n*4)
  for(let i=0;i<n*n;i++){
    const wire=(i%n)%32<4||Math.floor(i/n)%32<4
    data.set([206,210,207,wire?255:0],i*4)
  }
  const map=new T.DataTexture(data,n,n)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(10,10)
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.anisotropy=8;map.needsUpdate=true
  const mat=new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,color:0xd6d9d6})
  mat.onBeforeCompile=shader=>receiveLamps(shader,w,1.2)
  return mat
}

// The walkway behind its kerb, and the edge of the slab below the parapet.
export function walkway(w,batch,from,to,side){
  const {kerb,rise,inner,outer,cornice}=profile
  const rng=random(Math.round(from)+side*11),n=Math.max(1,Math.round((to-from)/bay)),l=(to-from)/n
  const k=side
  for(let i=0;i<n;i++){
    const s=from+i*l,e=s+l,path=.7+.12*rng()
    batch.quad([s,k*(kerb+.17),rise],[e,k*(kerb+.17),rise],[e,k*inner,rise],[s,k*inner,rise],[path,path,path*.72,path*.72],2.4,0xb4b2ac)
    for(let j=0;j<3;j++){
      const u=s+j*l/3,v=u+l/3-.01,tone=1.35+.35*rng()
      batch.quad([u,k*kerb,-.1],[v,k*kerb,-.1],[v,k*(kerb+.012),rise],[u,k*(kerb+.012),rise],[tone*.55,tone*.55,tone,tone],1.7,0xe4e0d6)
      batch.quad([u,k*(kerb+.012),rise],[v,k*(kerb+.012),rise],[v,k*(kerb+.175),rise+.004],[u,k*(kerb+.175),rise+.004],tone,1.7,0xe4e0d6)
    }
    batch.quad([s,k*outer,-.3],[e,k*outer,-.3],[e,k*cornice,-.36],[s,k*cornice,-.36],1.3,2.4,0xe0dbce)
    batch.quad([s,k*cornice,-.36],[e,k*cornice,-.36],[e,k*cornice,-.72],[s,k*cornice,-.72],1.2,2.4,0xe0dbce)
  }
}
function soffit(batch,from,to,depth,half,web){
  const n=Math.max(1,Math.round((to-from)/bay)),l=(to-from)/n
  for(let i=0;i<n;i++){
    const s=from+i*l,e=s+l
    for(const k of [-1,1]){
      batch.quad([s,k*profile.cornice,-.72],[e,k*profile.cornice,-.72],[e,k*half,-.95],[s,k*half,-.95],.34,3,0xd6d1c4)
      if(web)batch.quad([s,k*half,-.95],[e,k*half,-.95],[e,k*half,-depth],[s,k*half,-depth],[.62,.62,.46,.46],3,0xdcd7ca)
    }
    if(web)batch.quad([s,-half,-depth],[e,-half,-depth],[e,half,-depth],[s,half,-depth],.27,3,0xd6d1c4)
  }
}

// Two beam bridges on the way up: one over a side stream, and a viaduct
// where the valley wall is too steep to hold an embankment.
function* bridges(w){
  const {track}=w,concrete=masonry(w)
  for(const {from,to} of track.spans){
    if(from===track.dam.from)continue
    yield
    const deck=stoneBatch(w,'Vidraru • bridge',Math.round(from)),under=stoneBatch(w,'Vidraru • piers',Math.round(from)+1)
    for(const side of [-1,1]){
      walkway(w,deck,from-1.6,to+1.6,side)
      parapet(w,deck,from-1.6,to+1.6,side)
    }
    soffit(under,from-.4,to+.4,1.42,3.35,true)
    const spans=Math.max(1,Math.round((to-from)/14.5))
    for(let i=0;i<=spans;i++){
      const s=from+(to-from)*i/spans,end=i===0||i===spans,p=track.sample(s)
      const reach=end?4.75:3.7
      let low=0
      for(const d of [-reach,0,reach]){const q=point(p,d);low=Math.min(low,w.ground(q.x,q.z)-p.y)}
      low-=1.2
      if(end){
        const inwards=i?-1:1
        under.slab(s-inwards*2.6,s+inwards*.35,-reach,reach,low,-.74,.68,3.4,0xd9d3c4)
        under.slab(s-inwards*.2,s+inwards*.75,-3.7,3.7,low,-1.42,.72,3.4,0xd9d3c4)
        continue
      }
      under.slab(s-.62,s+.62,-3.75,3.75,-2.15,-1.42,.6,3,0xdcd7ca)
      for(const d of [-2.35,2.35]){
        // A tapered column with chamfered corners reads as round enough.
        const ring=(y,r)=>[[s-r,d-r*.55,y],[s-r*.55,d-r,y],[s+r*.55,d-r,y],[s+r,d-r*.55,y],[s+r,d+r*.55,y],[s+r*.55,d+r,y],[s-r*.55,d+r,y],[s-r,d+r*.55,y]]
        const a=ring(low,.72),b=ring(-2.15,.56)
        for(let j=0;j<8;j++)under.quad(a[j],a[(j+1)%8],b[(j+1)%8],b[j],[.5,.5,.72,.72],3,0xdcd7ca)
      }
    }
    deck.finish(concrete,430)
    under.finish(concrete,640)
  }
}

// The steel comb plates where a deck meets solid ground. The tyres knock
// over the same stations in the suspension.
function joints(w){
  const {track}=w,p=[],ix=[],tint=[],half=profile.kerb-.03,n=26
  for(const s of track.joints)for(const [a,b,shade] of [[-.15,-.045,1],[-.045,.045,.16],[.045,.15,.93]]){
    for(let i=0;i<=n;i++){
      const d=-half+2*half*i/n
      for(const e of [a,b]){
        const q=point(track.sample(s+e),d)
        p.push(q.x,q.y+roadHeight(d,s+e,track.width*.5,false,track)+(shade<.5?.0035:.0065),q.z)
        tint.push(...color(0x8b8883,shade*(.82+.3*Math.abs(Math.sin(i*2.7)))))
      }
      const v=p.length/3-2
      if(i)ix.push(v-2,v-1,v,v-1,v+1,v)
    }
  }
  const mesh=new T.Mesh(geometry(p,ix,tint),new T.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.55,side:T.DoubleSide}))
  mesh.name='Vidraru • joints';mesh.receiveShadow=true
  w.put(mesh)
}

export function* makeDecks(w){
  const {track}=w,[a,b]=track.dam.crest
  const concrete=masonry(w),wires=wireMesh(w),length=24
  deckCourse(w)
  yield* bridges(w)
  joints(w)
  for(let s=a;s<b-1;s+=length){
    yield
    const e=Math.min(b,s+length),batch=stoneBatch(w,'Vidraru • crest',Math.round(s)),mesh=stoneBatch(w,'Vidraru • parapet mesh',Math.round(s)+3)
    for(const side of [-1,1]){
      walkway(w,batch,s,e,side)
      crestParapet(w,batch,mesh,s,e,side)
    }
    soffit(batch,s,e,.95,3,false)
    // Brackets carry the walkway out over the face of the dam.
    for(let u=s+1.1;u<e;u+=2.2)for(const k of [-1,1]){
      if(u<track.dam.from||u>track.dam.to)continue
      batch.block([[u-.16,k*2.9,-1.95],[u-.16,k*2.9,-.74],[u-.16,k*4.6,-.74],[u-.16,k*4.6,-.98]],
        [[u+.16,k*2.9,-1.95],[u+.16,k*2.9,-.74],[u+.16,k*4.6,-.74],[u+.16,k*4.6,-.98]],.6,2.2,0xdcd7ca)
    }
    batch.finish(concrete,900)
    const panels=mesh.finish(wires,95,false)
    panels.castShadow=false
  }
  // Along the lake a plain stone parapet guards the drop to the water.
  for(const [from,to,side] of lakeWalls){
    yield
    for(let s=from;s<to-1;s+=30){
      const e=Math.min(to,s+30),batch=stoneBatch(w,'Vidraru • lake wall',Math.round(s))
      parapet(w,batch,s,e,side,{inner:4.02,outer:4.42,foot:-.25,skirt:-1.7,top:.74,cap:.85})
      batch.finish(concrete,520)
    }
    const n=Math.ceil((to-from)/4.4),l=(to-from)/n
    for(let i=0;i<n;i++){
      const p=track.sample(from+(i+.5)*l)
      const wall=w.course?.box(point(p,side*4.22,-.6),.4,l+.08,1.45,p.heading,'stone')
      if(wall)wall.railFace=2
    }
  }
}
const lakeWalls=[[2983,3132,-1]]

// Low blocks of dressed stone with gaps between them, as on every older
// mountain road, where there is no steel rail.
const blockRows=[[338,416,1],[644,696,1],[980,1036,1],[1244,1326,1],[2254,2326,1],[3262,3312,-1],[3644,3696,-1]]
export function* stoneBlocks(w){
  const {track}=w,rng=random(9120),stone=masonry(w)
  for(const [from,to,side] of blockRows){
    yield
    const batch=stoneBatch(w,'Vidraru • stone blocks',from)
    for(let s=from;s<to-2;s+=3.55){
      const l=2.05+.14*rng(),d=side*(4.28+.05*rng()),p=track.sample(s+l/2),q=point(p,d)
      const top=.62+.07*rng(),k=.24,low=w.ground(q.x,q.z)-p.y-.35,tone=1.05+.4*rng(),lean=(rng()-.5)*.05
      const ring=(y,r,e)=>[[s+e,d-r,y],[s+e,d+r,y+lean],[s+l-e,d+r,y+lean],[s+l-e,d-r,y]]
      const a=ring(low,k+.03,0),b=ring(top-.07,k,.01),c=ring(top,k-.07,.09)
      for(let j=0;j<4;j++){
        const n=(j+1)%4
        batch.quad(a[j],a[n],b[n],b[j],[tone*.62,tone*.62,tone,tone],1.9,0xd8d4c8)
        batch.quad(b[j],b[n],c[n],c[j],tone*1.08,1.9,0xd8d4c8)
      }
      batch.quad(c[0],c[1],c[2],c[3],tone*1.12,1.9,0xd8d4c8)
      const wall=w.course?.box({...q,y:p.y+low},k*2,l,top-low,p.heading,'stone')
      if(wall)wall.railFace=2
    }
    batch.finish(stone,430)
  }
}
