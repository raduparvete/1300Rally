import * as T from 'three'
import {noise,random} from '../noise.js'

// Four grades of noise in one tile: a fractal sum, two single octaves and
// a plain random value per texel.
export function grainMap(){
  const N=512,pixels=new Uint8Array(N*N*4),rand=random(1312)
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=4*(x+y*N),u=x/N,v=y/N
    let f=0,amp=.49
    for(let n=4;n<=256;n*=2,amp*=.52)f+=noise(u*n,v*n,n-1)*amp
    pixels[i]=255*f
    pixels[i+1]=255*noise(u*8,v*8,7)
    pixels[i+2]=255*noise(u*32,v*32,31)
    pixels[i+3]=255*rand()
  }
  const map=new T.DataTexture(pixels,N,N)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
