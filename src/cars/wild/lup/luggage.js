import {luggageFinish} from '../../dacia1300/cargoSurfaces.js'
import {material,tau} from '../../dacia1300/extSurface.js'

// What a family takes along. The slats of the rack end at 1.512 m.
const deck=1.513

// Pressed fibre board with a sewn edge, tin corners, two locks and a handle on
// the long side that faces the driver’s door.
function suitcase(b,m,strap,[x,z],[w,h,l],colour){
  const hide=luggageFinish('Vulcan fibre suitcase',colour,'leather'),y=deck+h/2
  b.box(hide,[x,y,z],[w,h,l],.022)
  for(const v of [.32,.68])b.box(m.seals,[x,deck+h*v,z],[w+.004,.006,l+.004],.002)
  b.box(m.seals,[x,y,z],[w+.002,.004,l+.002],.001)
  for(const i of [-1,1])for(const k of [-1,1])b.blob(m.trim,[x+i*(w/2-.017),y,z+k*(l/2-.017)],[.021,h*.44,.021],null,10)
  const side=x<0?-1:1,edge=x+side*w/2
  for(const k of [-1,1]){
    b.box(m.trim,[edge+side*.003,y+.004,z+k*l*.27],[.007,.032,.04],.003)
    b.box(m.steel,[edge+side*.005,y,z+k*.062],[.011,.018,.017],.003)
  }
  b.line(m.seals,[[edge+side*.006,y,z-.06],[edge+side*.026,y,z-.046],[edge+side*.028,y,z],[edge+side*.026,y,z+.046],[edge+side*.006,y,z+.06]],.0075,8,18)
  for(const k of [-1,1])strap(b,m,x,z+k*l*.36,w/2+.008,.03,h+.011,m.seat)
}
// Slatted fruit crate. The apples lie as they fell, one layer on top showing.
function crate(b,m,wood,fruit,[x,z],turn){
  const [w,h,l]=[.36,.17,.52]
  for(const s of [-1,1]){
    for(const y of [.035,.09,.145]){
      b.box(wood,[x+s*w/2,deck+y,z],[.011,.042,l],.002)
      b.box(wood,[x,deck+y,z+s*l/2],[w+.011,.042,.011],.002)
    }
    for(const k of [-1,1])b.box(wood,[x+s*(w/2-.014),deck+h/2,z+k*(l/2-.014)],[.024,h,.024],.002)
  }
  b.box(wood,[x,deck+.008,z],[w,.012,l],.002)
  b.box(m.seals,[x,deck+.075,z],[w-.02,.1,l-.02],.004)
  let seed=turn*7919+13
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<5;i++)for(let j=0;j<7;j++){
    const q=.031+r()*.006
    b.blob(fruit[r()<.68?0:1],[x-w/2+.044+i*.068+(r()-.5)*.012,deck+.133+r()*.018,z-l/2+.048+j*.071+(r()-.5)*.012],[q,q*.92,q],[r()*tau,0,r()],12)
  }
}

export function familyLuggage(b,m,entry,{strap,kitRoll}){
  if(entry.id==='bunicul'){
    const wood=material('Fruit crate',0xa88a5c,.83,.01),fruit=[material('Red apples',0x9c2a1c,.36,.01),material('Yellow apples',0xb9a23a,.4,.01)]
    crate(b,m,wood,fruit,[-.29,.42],1);crate(b,m,wood,fruit,[.12,.43],2);crate(b,m,wood,fruit,[-.09,1.0],3)
    for(const [x,z] of [[-.29,.42],[.12,.43],[-.09,1.0]])strap(b,m,x,z,.192,.024,.2,m.seat)
    kitRoll(b,m,.42,.74,0x6b3f33)
  }else{
    suitcase(b,m,strap,[-.19,.6],[.5,.19,.76],0x7a5233)
    suitcase(b,m,strap,[.3,.52],[.36,.15,.56],0x3e4a41)
    suitcase(b,m,strap,[.12,1.18],[.62,.14,.3],0x8d7a5b)
  }
}
