import {deckSeam,stamp} from '../dacia1300/extBody.js'

// Two-tone patrol cars: white over blue, parted along the pressed crease of
// the flank. The name stands on the front door, between its leading edge and
// the handle. No photograph of the seventies shows a comma under the T.
const letters={
  M:[.98,[[0,0],[0,1],[.27,1],[.49,.42],[.71,1],[.98,1],[.98,0],[.78,0],[.78,.66],[.57,.09],[.41,.09],[.2,.66],[.2,0]]],
  I:[.21,[[0,0],[0,1],[.21,1],[.21,0]]],
  L:[.58,[[0,0],[0,1],[.21,1],[.21,.18],[.58,.18],[.58,0]]],
  T:[.7,[[.245,0],[.245,.82],[0,.82],[0,1],[.7,1],[.7,.82],[.455,.82],[.455,0]]],
  A:[.88,[[0,0],[.32,1],[.56,1],[.88,0],[.655,0],[.6,.2],[.28,.2],[.225,0]],[[.33,.365],[.55,.365],[.44,.77]]]
}
const word='MILITIA',gap=.135
const span=[...word].reduce((x,k)=>x+letters[k][0]+gap,-gap)
// From left to right on both sides: metres along the canvas and up from the sill.
export function militia(c,left,low,width,high,colour){
  c.save()
  c.translate(left,low)
  c.scale(width/span,-high)
  c.fillStyle=colour
  let x=0
  for(const k of word){
    const [w,...rings]=letters[k]
    c.beginPath()
    for(const ring of rings){
      ring.forEach(([a,b],i)=>i?c.lineTo(x+a,b):c.moveTo(x+a,b))
      c.closePath()
    }
    c.fill('evenodd')
    x+=w+gap
  }
  c.restore()
}

export const door={front:-.728,back:-.036}
export function militiaSide(c,w,h,s,entry){
  const at=z=>(2.4-s*z)*w/4.8,up=y=>(1-y)*h
  c.fillStyle=entry.lower
  c.beginPath()
  c.moveTo(at(-2.4),h)
  for(let z=-2.4;z<=2.4;z+=.02)c.lineTo(at(z),up(stamp(Math.max(-1.988,Math.min(2.172,z)))))
  c.lineTo(at(2.4),h)
  c.closePath();c.fill()
  const left=Math.min(at(door.front),at(door.back)),width=Math.abs(at(door.back)-at(door.front))
  militia(c,left,up(.7155),width,.146*h,entry.lettering)
}
// Panels across the car. In front the blue starts on the same crease. Behind
// it fills everything below the lid of the boot, while the ends of the wings
// beside the lid stay white down to the crease, behind the tail lamps.
export function militiaEnd(c,w,h,entry,behind){
  c.fillStyle=entry.lower
  const row=y=>(1-y)*h,low=row(stamp(behind?2.172:-1.988))
  c.fillRect(0,low,w,h-low)
  if(!behind)return
  const seam=deckSeam(2.172),top=row(.7045)
  c.fillRect((.5-seam/2)*w,top,seam*w,low-top+1)
}
