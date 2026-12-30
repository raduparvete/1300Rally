import {casting,galvanised,graphite,iron,rubber} from './machining.js'

// V-belt on common tangents of the crank, water pump and alternator. Each
// pulley is [x, y, radius], in that order.
export function beltDrive(b,pulleys,z){
  const ax=pulleys[2][0]
  for(let i=0;i<3;i++){
    const [x,y,r]=pulleys[i]
    const [xx,yy,rr]=pulleys[(i+1)%3]
    b.cyl(graphite,[x,y,z],r,.021,'z',31)
    b.cyl(iron,[x,y,z],r-.006,.034,'z',32)
    b.cyl(casting,[x,y,z-.013],r*.6,.021,'z',20)
    b.bolt([x,y,z-.025],.013,'z',galvanised,true)
    const dx=xx-x,dy=yy-y,d=Math.hypot(dx,dy),delta=(r-rr)/d
    const f=Math.sign(ax)*Math.sqrt(1-delta*delta)
    const nx=(dx*delta-dy*f)/d,ny=(dy*delta+dx*f)/d
    b.rod(rubber,[x+r*nx,y+r*ny,z],[xx+rr*nx,yy+rr*ny,z],.007,7)
  }
}
