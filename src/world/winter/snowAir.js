import * as T from 'three'

// Drawn straight to the screen, three.js lays fog over colours that have
// been through the tone curve, but the fog itself skips it. The sky does
// not, so hills that should melt into falling snow stood out in violet.
// Here the fog takes the same curve. Frames that are developed later, and
// the sky's own shader, still read the plain colour.
const into=[[.59719,.35458,.04823],[.07600,.90834,.01566],[.02840,.13383,.83777]]
const back=[[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]]
const turn=(m,[r,g,b])=>m.map(k=>k[0]*r+k[1]*g+k[2]*b)
const film=v=>(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081)

export class SnowAir extends T.Color{
  constructor(colour,lens){
    super(colour)
    this.lens=lens
  }
  clone(){return new SnowAir(this,this.lens)}
  getRGB(target,space=T.ColorManagement.workingColorSpace){
    if(space!==T.SRGBColorSpace||!this.lens)return super.getRGB(target,space)
    const light=this.lens.toneMappingExposure/.6
    const seen=turn(back,turn(into,[this.r*light,this.g*light,this.b*light]).map(film))
    const colour=new T.Color().setRGB(...seen.map(v=>Math.min(1,Math.max(0,v))))
    return colour.getRGB(target,space)
  }
}
