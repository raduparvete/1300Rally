import {whole} from '../steps.js'
import * as T from 'three'
import {random,noise,smooth,color} from './core.js'
import {standAt} from './pasture.js'
import {reflectionLayer} from './probe.js'
import {waterLayer} from './wetMirror.js'
import {treeCard,clipTreeCards} from './treeCards.js'

// The lattice towers have four separate collision posts. Leave room for
// the braces between them and an access strip outside the concrete feet.
export function towerExclusion(w){
  const feet=w.course?.objects.filter(p=>p.yard==='pylon')||[]
  return (x,z)=>feet.some(p=>(x-p.x)**2+(z-p.z)**2<5.2**2)
}

// The two scatters overlap on the lower slopes. Keep their edges irregular
// but don't draw a second trunk through a tree already in the near stand.
function occupied(w,{x,z}){
  // Within 100 metres only the interactive stand places solid trunks.
  if(w.plots.clear(x,z,.81)||w.nearest(x,z).d<100)return true
  const {beds,cell}=w.woodland
  for(let i=Math.floor((x-2)/cell);i<=Math.floor((x+2)/cell);i++){
    for(let j=Math.floor((z-2)/cell);j<=Math.floor((z+2)/cell);j++){
      const list=beds.get(i*65536+j)
      if(list?.some(t=>(t.x-x)**2+(t.z-z)**2<4))return true
    }
  }
  return false
}

// Overlapping bands of spruce over the foothills outside the works. Use
// the same terrain triangles as the close woods, with clearings running
// across the contours instead of continuing field boundaries up the rock.
function millWoods(w){
  const r=random(3706),tiles=[]
  for(let i=-2;i<3;i++)for(let j=-2;j<2;j++){
    const trees=[]
    for(let b=0;b<43;b++)for(let a=0;a<43;a++){
      const x=(43*i+a+r())*9,z=(43*j+b+r())*9
      const far=Math.hypot(Math.max(-x,0,x-246),Math.max(-z-132,0,z-151))
      if(far<69||far>666)continue
      const band=noise(.014*x+.005*z,.012*z-.008*x)
      const breakUp=noise(.052*x,.071*z)
      const grove=smooth(.18,.73,band+.42*breakUp)
      if(r()>grove*.68*smooth(81,188,far)*(1-smooth(541,665,far)))continue
      const y=w.ground(x,z),h=10.4+11*band+r()*7
      const kind=w.trees?.length>=14?(r()<.68?8:r()<.46?9:10):r()<.57?1:0
      const pigment=color(band>.58?0x405744:0x505c45,.74+.42*r())
      trees.push({x,y:y-1.6,z,h,width:h*(1.1+.44*r()),pigment,kind,a:r()})
    }
    if(trees.length)tiles.push(trees)
  }
  return tiles
}

// On the dry hills the trees follow the folds in the slopes. Leave bands of
// yellow grass between them, with scrubby, shorter crowns around the edges.
export function drillingWoods(w){
  const r=random(864620),tiles=[],local=w.trees?.length>=14
  for(let i=-3;i<2;i++)for(let j=-2;j<2;j++){
    const trees=[]
    for(let b=0;b<48;b++)for(let a=0;a<48;a++){
      const x=(48*i+a+r())*8.2,z=(48*j+b+r())*8.2
      const far=Math.hypot(Math.max(-244-x,0,x-40),Math.max(-143-z,0,z-164))
      if(far<58||far>640)continue
      const bend=noise(.008*x,.006*z)
      const belt=noise(.009*x+.006*z,.019*z-.01*x+bend*1.6)
      const glade=noise(.058*x,.054*z)
      const stand=smooth(.49,.91,belt+.35*glade)
      if(r()>.79*stand*smooth(58,146,far)*(1-smooth(518,640,far)))continue
      const h=5.1+4.4*stand+4.9*bend+3.1*r(),y=w.ground(x,z)
      const kind=local?(glade<.17?8:r()<.16?4:r()<.74?6:r()<.5?11:12):r()<.74?6:4
      const tint=glade<.15?0x4c6347:belt>.67?0x5b7142:bend>.49?0x969243:0x778452
      trees.push({x,y:y-.62,z,h,width:h*(1.08+.6*r()),pigment:color(tint,.65+.52*r()),kind,a:r()})
    }
    if(trees.length)tiles.push(trees)
  }
  return tiles
}

// The mixed woodland on the far hills is fixed in the world. The player
// never reaches these trees. Place their root on the same triangles that
// render the survey, including along the edges of lower-detail tiles.
export function remoteStands(w){
  // Tâmpa stands further east than the valleys of the other stages.
  const r=random(845809),tiles=[],span=368,{poiana}=w
  for(let i=-4;i<(poiana?9:4);i++)for(let j=-11;j<4;j++){
    const trees=[]
    const x0=i*span,z0=j*span
    const grid=41,dx=span/grid
    for(let b=0;b<grid;b++)for(let a=0;a<grid;a++){
      const x=x0+(a+r())*dx,z=z0+(b+r())*dx
      const far=poiana?Math.hypot(Math.max(0,x-1750,-x),Math.max(0,z,-z-1700)):Math.hypot(x,Math.max(0,z,-z-2600))
      if(far>1530)continue
      const cover=standAt(w.survey,x,z)
      const band=noise(.014*x,.017*z)
      const opportunity=smooth(.3,.86,cover+.26*band)
      const grove=smooth(.65,.89,band)*(.27+.6*noise(.061*x,.056*z))
      if(r()>opportunity+grove)continue
      if(w.pass&&w.ground(x,z)>58+96*band+27*cover)continue
      // Spruce ends at about 1,800 m, far below the Bucegi plateau.
      if(w.bucegi&&w.ground(x,z)>-395+70*band)continue
      const margin=poiana?w.farFromRoad(x,z)?999:w.nearest(x,z).d:far<309||w.pass&&far<740?w.nearest(x,z).d:far
      if(margin<127)continue
      const thin=r()
      if(thin>smooth(127,203,margin))continue
      const h=(8.6+7.61*band+6*cover+7*r())*(.78+.22*opportunity)
      const pigment=color(band>.58?0x5c683c:0x56614c,.51+.57*r())
      const local=w.trees?.length>=14
      const kind=local&&r()<.72?(r()<.533?8:r()<.68?9:10):r()<.48?0:r()<.67?1:2
      const width=h*((local?1.03:1.17)+.54*r())
      const turn=r()
      if(poiana){
        // Beech and maple in October, with spruce in the hollows.
        const leafy=noise(.021*x+7,.019*z)+.22*turn<.68,hue=.62*noise(.05*x,.047*z+3)+.38*((turn*7.3)%1)
        if(w.valley.kept(x,z,h*1.2,w.ground(x,z)))continue
        const ripe=color(hue>.68?0xa8562a:hue>.47?0xb78c3f:hue>.3?0x9b8d45:0x6e7842,.5+.6*((turn*13.7)%1))
        trees.push({x,y:w.ground(x,z)-.35,z,h:leafy?h*1.08:h*1.2,pigment:leafy?ripe:pigment,width:leafy?h*(.92+.3*turn):width,kind:leafy?local?(turn<.6?6:turn<.8?11:12):4:kind,a:turn})
        continue
      }
      // The valley axis above stops short of the longest roads and their
      // run-out. Check the real alignment after the random draws, so a tree
      // cleared from a late bend cannot move the rest of the woods.
      if(!w.farFromRoad(x,z)&&thin>=smooth(127,203,w.nearest(x,z).d))continue
      trees.push({x,y:w.ground(x,z)-.35,z,h,pigment,width,kind,a:turn})
    }
    if(trees.length)tiles.push(trees)
  }
  // The soft edge of a crown hides what is drawn after it, and the bright sky
  // shows through. Tâmpa is only seen from the road west of it, so draw the
  // trees furthest from there first.
  if(poiana){
    const away=t=>Math.hypot(t.x-200,t.z+700)
    for(const trees of tiles)trees.sort((a,b)=>away(b)-away(a))
    tiles.sort((a,b)=>away(b[b.length>>1])-away(a[a.length>>1]))
  }
  return tiles
}

export const distantTreeLine=whole(treeLineSteps)
export function* treeLineSteps(w,models,material,env){
  const matrix=new T.Matrix4()
  const works=w.track.id==='brasov',field=w.track.id==='berca'
  const blocks=w.track.winter?w.woodland.stands():works?millWoods(w):field?drillingWoods(w):remoteStands(w)
  // The six 165 m cube faces cannot reach the outer ridges. Split each
  // block once at load, leaving the full skyline in the flat wet mirror.
  // Include the diagonal of a face, crown width and off-course shoulder.
  const close=works||field?({x,z})=>Math.hypot(
    works?Math.max(-x,0,x-246):Math.max(-244-x,0,x-40),
    works?Math.max(-132-z,0,z-151):Math.max(-143-z,0,z-164)
  )<282:null
  const atTower=close&&towerExclusion(w)
  function populate(trees,layer){
    if(!trees.length)return
    const quad=treeCard(!w.track.winter&&w.trees?.length>=14)
    const cell=new T.InstancedBufferAttribute(new Float32Array(trees.length*2),2)
    quad.setAttribute('cell',cell)
    const batch=new T.InstancedMesh(quad,material,trees.length)
    // Billboard orientation is shared with the last LOD of the close trees.
    for(let i=0;i<trees.length;i++){
      const t=trees[i]
      const reach=t.width*models[t.kind].aspect
      cell.setXY(i,t.kind%2*4+Math.floor(t.a*4),Math.floor(t.kind/2))
      matrix.set(reach,0,.039*t.h,t.x, 0,t.h,0,t.y, 0,0,0,t.z, 0,0,0,1)
      batch.setMatrixAt(i,matrix)
      batch.setColorAt(i,t.pigment)
    }
    batch.computeBoundingSphere()
    clipTreeCards(batch,env)
    batch.layers.enable(layer)
    batch.name=works?'Brașov • foothills':field?'Buzău • hill groves':w.track.sign+' • distant spruce'
    batch.renderOrder=-9
    w.put(batch,w.poiana?3100:1410,true)
  }
  for(const trees of blocks){
    yield
    if(!close)populate(trees,reflectionLayer)
    else{
      const inner=[],outer=[]
      for(const tree of trees){
        if(!close(tree))outer.push(tree)
        else if(!atTower(tree.x,tree.z)&&!occupied(w,tree))inner.push(tree)
      }
      populate(inner,reflectionLayer)
      populate(outer,waterLayer)
    }
  }
}
