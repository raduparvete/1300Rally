import {texture,tau} from '../dacia1300/extSurface.js'

// Individual stamping dies. Coordinates are relative to each letter's centre.
const dies={
  C:[[[30,-51],[30,-69],[18,-88],[-17,-88],[-31,-70],[-31,68],[-18,88],[18,88],[31,70],[31,48]]],
  A:[[[-33,88],[-7,-88],[7,-88],[33,88]],[[-22,31],[22,31]]],
  R:[[[-31,88],[-31,-88],[16,-88],[30,-71],[30,-21],[15,-4],[-31,-4]],[[1,-4],[32,88]]],
  P:[[[-31,88],[-31,-88],[17,-88],[30,-71],[30,-11],[16,7],[-31,7]]],
  T:[[[-33,-88],[33,-88]],[[0,-87],[0,88]]],
  I:[[[-19,-88],[19,-88]],[[0,-88],[0,88]],[[-20,88],[20,88]]]
}

function stamp(c){
  c.fillStyle='#292b29'
  c.fillRect(0,0,768,384)
  c.lineJoin='round'
  c.lineCap='round'
  // Recess, rolled lip and worn paint. The die strikes vary in depth and angle.
  for(const [dy,colour,width] of [[4,'#100e0b',32],[-2,'#ffe39d',26],[0,'#e8b956',24]]){
    c.strokeStyle=c.fillStyle=colour
    c.lineWidth=width*.3
    c.beginPath()
    c.roundRect(15,14+dy,738,356,19)
    c.stroke()
    c.font='bold 57px Arial, sans-serif'
    c.textAlign='center'
    c.fillText('CALIFORNIA',384,80+dy,359)
    for(const [i,ch] of [...'CARPATI'].entries()){
      c.save()
      c.translate([87,188,290,390,491,590,677][i],214+dy+[1,-2,1,3,0,-2,2][i])
      c.rotate([-.014,.008,-.019,.014,-.008,.022,-.012][i])
      c.lineWidth=width+[0,-1,1,0,1,0,-1][i]
      c.beginPath()
      for(const line of dies[ch]){
        c.moveTo(...line[0])
        for(let j=1;j<line.length;j++)c.lineTo(...line[j])
      }
      c.stroke()
      c.restore()
    }
  }
}

// Low-frequency staining under the enamel, then smaller flakes and pitting.
// A fixed seed keeps each end of the car consistent across views and replays.
function patina(c,w,h,seed){
  const pixels=c.getImageData(0,0,w,h)
  if(!pixels?.data)return
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const field=Float32Array.from({length:256*256},random)
  function noise(x,y){
    const a=x|0,b=y|0,i=(a&255)+((b&255)<<8),j=(i+256)&65535
    const u=x-a,v=y-b
    return (field[i]*(1-u)+field[(i+1)&65535]*u)*(1-v)+(field[j]*(1-u)+field[(j+1)&65535]*u)*v
  }
  const p=pixels.data
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x),edge=Math.min(x,y,w-1-x,h-1-y)
    const dx=Math.min(Math.abs(x-160),Math.abs(x-608)),dy=Math.min(Math.abs(y-32),Math.abs(y-352))
    const rim=Math.max(0,1-edge/43),bolt=Math.max(0,1-(dx*dx+dy*dy)/1720)
    const streak=Math.max(0,1-dx/10)*Math.max(0,1-(y-32)/145)
    const stain=noise(x/72,y/57),flake=noise(x/16,y/13),pit=noise(x/4,y/4),grit=random()
    const wear=.39*stain+.28*flake+.21*pit+.12*grit+.28*rim+.27*bolt*(dx*dx+dy*dy<144?.32:1)+.15*streak+.06*y/h
    const stamped=p[i]>155
    const chip=stamped?(y<90?.115:.049):0
    const rust=Math.max(0,Math.min(1,(wear-.603-chip)*14))
    const oxide=.15+.44*flake+.47*pit+.36*(grit-.5)
    const light=.63+.38*stain+.23*grit-.15*rust-.14*streak
    p[i]=p[i]*light*(1-rust)+rust*166*oxide
    p[i+1]=p[i+1]*light*(1-rust)+rust*77*oxide
    p[i+2]=p[i+2]*light*(1-rust)+rust*35*oxide
  }
  c.putImageData(pixels,0,0)
}

export function californiaPlate(rear=false){
  return texture(768,384,(c,w,h)=>{
    stamp(c)
    for(const x of [160,608])for(const y of [32,352]){
      c.save()
      c.translate(x,y)
      c.rotate((x+y)/89)
      for(const [r,colour] of [[14,'#281a10'],[11,'#805437'],[8,'#4b4033']]){
        c.fillStyle=colour
        c.beginPath()
        c.arc(0,0,r,0,tau)
        c.fill()
      }
      c.fillStyle='#211911'
      c.fillRect(-7,-2,14,4)
      c.restore()
    }
    patina(c,w,h,rear?461:1968)
  })
}
