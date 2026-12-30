// The loading screen shows a car from the side, on a road at night. The strips
// of forest behind it were filmed once (tools/roadStrips.js). The car is
// photographed while the menu is open (carPortrait.js). Both use this camera,
// so that they fit together. Measured in metres, with the near wheels at zero.
export const lens={away:9.4,height:1.46}

// Each strip holds what stands between two depths behind the near wheels. Its
// proportions are right at the depth `at`. It is `length` metres long and
// repeats. In the picture it reaches from `bottom` to `top`.
export const roadStrips={
  far:{from:21,to:140,at:30,length:58,top:5.4,bottom:-.3},
  middle:{from:10.5,to:21,at:14.5,length:44,top:5.4,bottom:-.3},
  near:{from:4.4,to:10.5,at:6.6,length:34,top:5.4,bottom:-.3},
  road:{from:-2.8,to:4.4,at:1,length:22,top:.62,bottom:-.66},
  front:{from:-6.6,to:-2.8,at:-3.6,length:14,top:-.5,bottom:-2.75}
}
// How much smaller things are at some depth behind the near wheels.
export const shrink=at=>lens.away/(lens.away+at)

// A perspective camera whose picture runs from `left` to `right` and from
// `bottom` to `top` in the plane of the near wheels. The wheels stay round.
export function frameLens(camera,left,right,bottom,top,near,far){
  const k=near/lens.away
  camera.projectionMatrix.makePerspective(left*k,right*k,(top-lens.height)*k,(bottom-lens.height)*k,near,far,camera.coordinateSystem)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
