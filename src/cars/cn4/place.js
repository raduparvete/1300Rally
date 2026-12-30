import {mounted} from '../coachworks/papucNose.js'
import {frontSweep} from '../dacia1300/panelWarp.js'
import {tailSweep} from '../dacia1300/rear.js'

// Mouldings are given where they sit on the finished car. The saloon's ends
// are drawn flat and swept back afterwards, see panelWarp(). Undo that here.
export function onCar(b){
  return mounted(b,([x,y,z])=>{
    const depth=z<0?frontSweep(x,y):tailSweep(x,y)
    let q=z
    for(let i=0;i<40;i++){
      const u=Math.min(1,Math.max(0,(Math.abs(q)-1.61)/.36))
      q=.5*(q+z-u*u*(3-2*u)*depth)
    }
    return [x,y,q]
  })
}

// Find the station of a plan curve that lies at x, between two others.
export function stations(curve,from,to){
  return x=>{
    let a=from,d=to
    for(let i=0;i<26;i++){const t=(a+d)/2;if(curve.getPoint(t).x<x)a=t;else d=t}
    return (a+d)/2
  }
}
