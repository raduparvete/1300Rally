// The 24 kHz bank as the game unpacks it, from the lossless master.
import {readFileSync} from 'node:fs'
import {cues,clipRate} from '../src/soundBank.js'

const wav=readFileSync(new URL('../masters/audio/garage.wav',import.meta.url))
export const master=new DataView(wav.buffer,wav.byteOffset,wav.byteLength)
export function clipBank(ctx){
  return Object.fromEntries(Object.entries(cues).map(([name,[start,n]])=>{
    const clip=ctx.createBuffer(1,n,clipRate),a=clip.getChannelData(0)
    for(let i=0;i<n;i++)a[i]=master.getInt16(44+2*(start+i),true)/32768
    return [name,clip]
  }))
}
