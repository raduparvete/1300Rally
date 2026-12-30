import {Euler,Group,Matrix4,Vector3} from 'three'
import {batch} from '../dacia1300/extSurface.js'
import {apertures,divide} from './pressings.js'
import {opening,innerFace,revealTrim,cardFace} from './trim.js'
import {doorCard} from '../cabins/doorCard.js'
import {innerDoor} from '../logan/interior.js'

// Keep the exterior paint, window, weatherstrips and handle in their
// original draws. A loose door owns ranges in those same vertex buffers.
function onDoor(body,index){
  const out={compact:body.compact}
  for(const key of ['add','grid','box','line','rod','cyl','blob'])
    out[key]=(...args)=>body.onDoor(index,()=>body[key](...args))
  return out
}

function pinOnJamb(group,centre){
  const p=new Vector3()
  let best=Infinity,anchor
  for(const mesh of group.children){
    const attr=mesh.geometry.attributes.position
    for(let i=0;i<attr.count;i++){
      const gap=p.fromBufferAttribute(attr,i).distanceToSquared(centre)
      if(gap<best){
        best=gap
        anchor={attr,i,offset:centre.clone().sub(p)}
      }
    }
  }
  return anchor
}

// Hold just the damaged intervals of an opened door. The press remembers
// the undamaged shape separately. Before pressing another dent we give it
// the last folded shape in body coordinates, never the rotating one.
function rangesFor(mesh,slots){
  const g=mesh.geometry
  if(!g.userData.doors)return
  const {position,normal}=g.attributes
  for(const {index,start,count} of g.userData.doors){
    slots[index].ranges.push({position,normal,offset:3*start,length:3*count})
  }
  // One conservative culling sphere for all hinge positions. Keep the
  // precise rest bounds used by the garage and shutter sizing unchanged.
  g.computeBoundingSphere()
  g.boundingSphere.radius+=1.24
}

function write(d,capture,reset){
  const e=d.hinge.matrix.elements
  for(const part of d.ranges){
    const {position,normal,offset,length}=part,p=position.array,n=normal.array
    if(capture){
      part.rest??=new Float32Array(length)
      part.normals??=new Float32Array(length)
      part.rest.set(p.subarray(offset,offset+length))
      part.normals.set(n.subarray(offset,offset+length))
    }
    if(reset){
      p.set(part.rest,offset)
      n.set(part.normals,offset)
    }else{
      const a=part.rest,b=part.normals
      for(let j=0,k=offset;j<length;j+=3,k+=3){
        const x=a[j],y=a[j+1],z=a[j+2],u=b[j],v=b[j+1],w=b[j+2]
        p[k]=e[0]*x+e[4]*y+e[8]*z+e[12]
        p[k+1]=e[1]*x+e[5]*y+e[9]*z+e[13]
        p[k+2]=e[2]*x+e[6]*y+e[10]*z+e[14]
        n[k]=e[0]*u+e[4]*v+e[8]*w
        n[k+1]=e[1]*u+e[5]*v+e[9]*w
        n[k+2]=e[2]*u+e[6]*v+e[10]*w
      }
    }
    for(const attr of [position,normal]){
      // An existing full-buffer press must still reach the GPU. Avoid
      // unbounded range queues while an AI car is outside the frustum.
      if(reset||capture||attr.updateRanges.length>96){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,attr.array.length)
      }else if(!attr.updateRanges.length||attr.updateRanges[0].count!==attr.array.length)
        attr.addUpdateRange(offset,length)
      attr.needsUpdate=true
    }
  }
}

function close(d){
  if(!d.active)return
  write(d,false,true)
  d.active=d.jamb.visible=d.card.visible=false
  d.hinge.matrix.identity()
  d.hinge.matrixWorldNeedsUpdate=true
}

const pin=new Vector3(),angles=new Euler(),back=new Matrix4()
function pose(d,state){
  if(!state?.loose||!(state.angle>.002)){close(d);return}
  const {angle,drop=0}=state
  if(d.active&&angle===d.angle&&drop===d.drop)return
  d.angle=angle
  d.drop=drop
  const {attr,i,offset}=d.anchor
  pin.fromBufferAttribute(attr,i).add(offset)
  d.sag=Math.atan2(drop,d.span)
  angles.set(d.sag,d.s*angle,-d.s*.32*d.sag,'YXZ')
  const matrix=d.hinge.matrix
  matrix.makeRotationFromEuler(angles).setPosition(pin)
  matrix.multiply(back.makeTranslation(-pin.x,-pin.y,-pin.z))
  d.hinge.matrixWorldNeedsUpdate=true
  write(d,!d.active,false)
  d.active=d.jamb.visible=d.card.visible=true
}

export function prepareDoors(body,m,p,mould){
  const die=apertures(p),slots=[],all=[],aux=[]
  const build=name=>mould?mould(name,m):batch(name)
  for(const s of [-1,1])for(const rear of die.back?[0,1]:[0]){
    const index=(s<0?0:2)+rear
    const title=(rear?'Rear':'Front')+(s<0?' left':' right')+' door'
    const hinge=new Group()
    hinge.name=title+' hinges'
    hinge.matrixAutoUpdate=false
    const slot={s,rear,index,title,hinge,ranges:[],batch:onDoor(body,index),active:false}
    slots[index]=slot
    all.push(slot)
  }
  // The Break's third opening on each side is stationary cargo glass.
  // Never let its index wrap into the opposite front door.
  const get=(s,n)=>n<2?slots[(s<0?0:2)+n]?.batch||body:body
  body.doors={get,
    surface(s,...args){divide(body,[get(s,0),get(s,1)],die,!!mould,...args)},
    fit(profile){
      for(const d of all){
        const shape=opening(profile,die,d.s,d.rear)
        if(profile.logan)innerDoor(d.batch,m,d.s,d.rear)
        else innerFace(d.batch,m,shape,profile)
        const fixed=build(d.title+' jamb'),trim=build(d.title+' trim')
        revealTrim(fixed,trim,m,shape,profile,d.s,d.rear,!!mould)
        d.jamb=fixed.finish()
        d.card=trim.finish()
        if(!mould&&!profile.logan)
          d.card.add(doorCard({face:cardFace(shape),s:d.s,rear:d.rear,profile,paint:m.ivory.color,late:!!m.cn4}))
        d.jamb.visible=d.card.visible=false
        const foot=shape.side(0,.795,.039)
        d.span=shape.side(1,.795)[2]-foot[2]
        d.anchor=pinOnJamb(d.jamb,new Vector3(...foot))
        aux.push(d.jamb,d.card)
      }
    }
  }
  let history,mirrors
  return {
    finish:()=>aux,
    mount(shell,optics){
      mirrors=optics
      for(const mesh of shell.children)if(mesh.geometry)rangesFor(mesh,slots)
      for(const d of all){
        if(!d.card)continue
        d.hinge.add(d.card)
        shell.add(d.jamb,d.hinge)
      }
      mirrors?.mountDoors?.(slots[0].hinge,slots[2].hinge)
    },
    beforeDents(c){
      if(history===c?.strikes)return
      history=c?.strikes
      for(const d of all)close(d)
    },
    // shown: doors held open in the garage. The damage record stays as it is.
    update(c,shown){
      const state=shown||c?.doors
      for(const d of all)if(d.card)pose(d,state?.[d.index])
      const left=slots[0]
      mirrors?.swingDoor?.(left.active?left:null)
    }
  }
}
