import {pressedCentre} from '../../dacia1300/steelWheel.js'
import {stance} from '../stance.js'

// The saloon's steel wheel with a wider band welded in outside the disc, a
// common trick of the time. The disc and its hubcap stay by the hub, so they
// sit 20 mm deeper than usual. The hub stretches the mould to the tyre.
const stretch=stance.lup.tyre/.155,inset=.0035
export function deepWheel(b,m,lathe){
  lathe(m.rim,[[-.064,.176],[.058,.179],[.0695,.178],[.0758,.1735],
    [.0766,.1695],[.0725,.1655],[.0665,.163],[.058,.1615],[.0535,.158],[.0525,.151],[.0522,.144],[.0525,.136]],64)
  pressedCentre(b,m,lathe,x=>(x+inset)/stretch,stretch)
}
