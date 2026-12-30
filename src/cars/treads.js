import {LatheGeometry,MeshStandardMaterial,Vector2} from 'three'
import {batch,material,tau} from './dacia1300/extSurface.js'

// Moulds for the 155 mm tyre at a radius of 290 mm. The hub scales them
// to the car. The bands are the raised rings beside the lettering.
const bands=[[[.076,.179],[.081,.184],[.082,.193],[.08,.196]],[[.076,.258],[.08,.249],[.08,.244],[.078,.239]]]
const compound=material('Tread edge',0x302d28,.84)
const steel=new MeshStandardMaterial({name:'Tyre studs',color:0xc9ced1,metalness:.88,roughness:.33})

// One block, cut across by sipes when it has more than one slat. X runs
// across the tyre, t is the angle round it, yaw slants the block.
function lug(b,x,t,r,[w,h,l],yaw=0,slats=1,sipe=.0016){
  const each=(l-sipe*(slats-1))/slats
  for(let i=0;i<slats;i++){
    const d=(i-(slats-1)/2)*(each+sipe),a=t+d*Math.cos(yaw)/r
    b.box(compound,[x+d*Math.sin(yaw),r*Math.cos(a),r*Math.sin(a)],[w,h,each],0,[a,yaw,0,'XYZ'])
  }
}
const round=(n,emit)=>{for(let i=0;i<n;i++)emit(i*tau/n,i)}

const moulds={
  // Five close ribs with narrow cuts. Almost all of it is rubber.
  road(b){
    round(58,(t,i)=>{
      lug(b,0,t,.2852,[.0235,.0096,.0292],.16)
      for(const s of [-1,1]){
        lug(b,s*.0287,t+.036,.2850,[.0262,.0096,.0291],s*.3)
        lug(b,s*.0562,t+(i%2)*.008,.2822,[.0222,.011,.0283],s*.1)
        lug(b,s*.0716,t,.2718,[.0085,.018,.0176],s*.1)
      }
    })
  },
  // Tall staggered blocks a finger apart, and paddles on the shoulder.
  gravel(b){
    round(25,(t,i)=>{
      const half=tau/50
      lug(b,(i%2?1:-1)*.0045,t,.2858,[.0405,.0155,.0385],i%2?.32:-.32)
      for(const s of [-1,1]){
        lug(b,s*.0405,t+half,.2852,[.0305,.0155,.0402],-s*.2)
        lug(b,s*.0655,t+half*(s>0?.45:.55),.2788,[.0196,.0175,.0355],0)
        lug(b,s*.0757,t+half,.2608,[.0135,.0262,.0268],0)
      }
    })
  },
  // Arrow-shaped rows cut into thin slats that open against the snow.
  snow(b){
    round(38,t=>{
      for(const s of [-1,1]){
        lug(b,s*.0128,t,.2852,[.0208,.0115,.0378],-s*.62,4)
        lug(b,s*.0382,t+.062,.2848,[.0238,.0115,.0372],-s*.42,4)
        lug(b,s*.0622,t+.112,.2812,[.0196,.0135,.0352],-s*.12,3)
        lug(b,s*.0742,t+.112,.2662,[.0098,.0228,.0212],0)
      }
    })
  }
}
// The studded tyre is a winter tyre with solid blocks. Its pins sit in
// eight tracks, so no two of them follow each other through the same ice.
moulds.studded=b=>{
  round(38,t=>{
    for(const s of [-1,1]){
      lug(b,s*.0128,t,.2852,[.0208,.0115,.0372],-s*.62,2)
      lug(b,s*.0382,t+.062,.2848,[.0238,.0115,.0368],-s*.42,2)
      lug(b,s*.0622,t+.112,.2812,[.0196,.0135,.0352],-s*.12,2)
      lug(b,s*.0742,t+.112,.2662,[.0098,.0228,.0212],0)
    }
  })
}
function pins(b){
  round(38,(t,i)=>{
    const pin=(x,a,r)=>b.cyl(steel,[x,r*Math.cos(a),r*Math.sin(a)],.0017,.0125,[a,0,0],6,.0027)
    for(const s of [-1,1]){
      if((i+(s>0))%2)pin(s*.0095,t+.02,.2885)
      pin(s*(i%2?.0335:.0428),t+.062+(i%2?.03:-.03),.2882)
      pin(s*(i%2?.0585:.0668),t+.112+(i%2?-.034:.034),.2853)
    }
  })
}
export const treadLooks=Object.keys(moulds)

// Geometry for one look: the blocks, with the side bands where the tyre has
// them, and the pins. The blocks are modelled, so on a car whose own tread is
// a picture they all take the plain middle of it.
export function treadGeometry(look,banded=true){
  const b=batch('Tyre tread')
  if(banded)for(const path of bands)b.add(compound,new LatheGeometry(path.map(([x,r])=>new Vector2(r,x)),48).rotateZ(-Math.PI/2))
  moulds[look](b)
  const rubber=b.finish().children[0].geometry
  rubber.attributes.uv.array.fill(.5)
  if(look!=='studded')return {rubber,studs:null}
  const p=batch('Tyre studs')
  pins(p)
  return {rubber,studs:p.finish().children[0].geometry}
}
export const studSteel=steel
