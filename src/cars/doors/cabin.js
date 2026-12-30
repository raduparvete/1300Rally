import {DoubleSide,Float32BufferAttribute,MeshBasicMaterial} from 'three'
import {batch,block,group,surface,tube} from '../dacia1300/cabParts.js'
import {framePoint} from '../dacia1300/screenFrame.js'
import {windowStress} from '../dacia1300/tempered.js'
import {doorStations} from '../../doorDamage.js'

// The near-field pass uses the projected windscreen, with a deeper footwell
// than the outer shell. Match the top channel to the fixed A-pillar and the
// bottom of the glass to the padded rail, retaining the actual hinge angle.
const foot=-.944
function windowChannel(card,m,s,end){
  const point=(u,t)=>{
    const [x,y,z]=framePoint(s,.102+.851*t,.034,.012)
    return [x+u*(.34+s*(.792-.037*t)-x),y+.002*u,z+u*(end-.013-z)]
  }
  const edge=[point(0,0),point(0,.92),point(.035,.984),point(.119,1),
    point(.916,1),point(.983,.985),point(1,.933),point(1,0)]
  tube(card,m.rubber,.008,edge,31,7)
  tube(card,m.paint,.005,edge.map(([x,y,z])=>[x+s*.008,y,z+.003]),31,6)
  return point
}

// Only damaged panes need a side-window pass. The clear region stays
// transparent and the missing granules show the track through the opening.
export function temperedGlass(){
  const glass=new MeshBasicMaterial({color:0x9eaeaf,transparent:true,opacity:.028,
    side:DoubleSide,depthWrite:false,forceSinglePass:true})
  glass.name='Cabin side glass'
  glass.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 paneUV;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','paneUV=uv;\n#include <begin_vertex>')
    shader.fragmentShader='varying vec2 paneUV;\n'+shader.fragmentShader
  }
  const stress=windowStress(glass)
  return {glass,stress}
}

function jamb(shell,m,s,end){
  const x=.34+s*.787
  const run=end-foot
  block(shell,m.paint,.104,.053,run+.041,x,-.913,foot+run/2,.006)
  block(shell,m.rubber,.063,.015,run-.02,x-s*.023,-.881,foot+run/2,.005)
  block(shell,m.bakelite,.089,.701,.406,x,-.554,end+.219,.009)
  block(shell,m.paint,.046,1.103,.052,x-s*.013,-.332,end+.035,.008)
  tube(shell,m.rubber,.012,[[x-s*.021,-.846,end+.014],[x-s*.021,-.22,end+.014],
    [x-s*.044,.207,end+.012],[x-s*.043,.238,end-.03],[x-s*.042,.247,end-.16]],20)
  block(shell,m.graphite,.01,.063,.036,x-s*.039,-.456,end+.039,.004)
  tube(shell,m.metal,.004,[[x-s*.031,-.451,end+.026],[x-s*.031,-.451,end-.008],
    [x-s*.031,-.476,end-.008],[x-s*.031,-.476,end+.026]],13)
}

export function cabinDoors(cabin,shell,m,family){
  const [[pin,end]]=doorStations({family})
  const {glass,stress}=temperedGlass()
  const sides=[-1,1].map(s=>{
    const x=.34+s*.789
    const hinge=group(cabin,x,-.338,foot)
    hinge.name=(s<0?'Left':'Right')+' cabin door hinges'
    const card=group(hinge,-x,.338,-foot)
    jamb(shell,m,s,end)
    return {s,hinge,card,index:s<0?0:2}
  })
  return {
    end,
    get:s=>sides[s<0?0:1].card,
    mount(mirror){
      for(const d of sides){
        const {s,card,index}=d
        const edge=windowChannel(card,m,s,end)
        batch(card)
        const pane=surface(card,glass,6,5,(u,t)=>edge(s<0?u:1-u,t))
        const n=pane.geometry.attributes.position.count
        pane.geometry.setAttribute('paneSlot',new Float32BufferAttribute(new Float32Array(n).fill(index+1),1))
        pane.name=(s<0?'Left':'Right')+' cabin side glass'
        d.pane=pane
      }
      // The mirror's broken-stem motion remains local to the moving door.
      sides[0].card.add(mirror)
    },
    update:swingSides(sides,stress,end-pin)
  }
}

export const swingSides=(sides,stress,span)=>(c,shown)=>{
  stress(c)
  for(const {s,hinge,pane,index} of sides){
    const door=(shown||c?.doors)?.[index]
    const open=door?.loose&&door.angle>.002
    const sag=open?Math.atan2(door.drop||0,span):0
    hinge.rotation.set(sag,open?s*door.angle:0,-s*.32*sag,'YXZ')
    pane.visible=c?.corners?.[index]?.pane>.108
  }
}
