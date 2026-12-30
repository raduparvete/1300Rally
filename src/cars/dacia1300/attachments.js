import {Vector3} from 'three'

const pin=new Vector3()
const rotated=new Vector3()

// The end farthest from the torn bracket remains pinned. Both ends can
// drop together after a square hit. Use the same joint for the chrome,
// number-plate lamps, rubber overriders and auxiliary light brackets.
export function bracket(beam,c,axle,travel){
  const left=c?.corners[axle].mount||0,right=c?.corners[axle+2].mount||0
  const side=(right-left)/Math.max(left,right,.035)
  const both=1-Math.abs(side)
  const end=axle?1:-1
  const drop=Math.min(travel||0,axle?.308:.267)
  pin.set(-Math.sign(side)*(axle?.416:.407),axle?.435:.397,axle?2.135:-1.945)
  beam.rotation.set(.39*end*drop,-.288*end*drop*side,-.827*side*drop,'YXZ')
  beam.position.copy(pin).sub(rotated.copy(pin).applyQuaternion(beam.quaternion))
  beam.position.y-=both*drop*.84
  beam.position.z+=end*.085*drop
}

// Bonnets are hinged at the nose, except for the Logan's, which is hinged below
// the windscreen and opens the other way.
export const lidTurn=p=>p?.bonnetHinge?1.02/1.238:-1

export function fittings(fore,aft,c){
  bracket(fore,c,0,c?.frontHang)
  bracket(aft,c,1,c?.backHang)
}

// Hinge is at the nose. Cockpit geometry uses a longer projection to
// preserve the near-camera field of view, so reduce its angle accordingly.
export function liftBonnet(hood,c){
  pin.set(.34,-.365,-2.61)
  hood.rotation.x=-.716*(c?.lid||0)
  hood.position.copy(pin).sub(rotated.copy(pin).applyQuaternion(hood.quaternion))
}
