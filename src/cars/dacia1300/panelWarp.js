import {shapeEnds} from '../coachworks/hardware.js'
import {tailSweep} from './rear.js'
import {breakSweep} from './breakProfile.js'
import {clamp} from './extSurface.js'

// How far the finished nose of the saloon stands back from its flat drawing.
export const frontSweep=(x,y)=>.072*x*x+.1*(.64-y)+.085*Math.max(0,.429-y)
export function panelWarp(shape,estate){
  // The Logan's panels are cut from a finished skin.
  if(shape?.logan)return ()=>{}
  // The bonnet and the grille wrap around the front corners. Below the
  // bumper both valances turn back toward the wheels. Warp the matching
  // trim along the same sections, transforming normals by the inverse slope.
  return mesh=>{
    if(shape?.ims)return
    if(shape)return shapeEnds(mesh,shape)
    if(!mesh.geometry)return
    const {position:p,normal:n}=mesh.geometry.attributes
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i)
      if(Math.abs(z)<1.61)continue
      const x=p.getX(i),y=p.getY(i),f=z<0
      const u=clamp((Math.abs(z)-1.61)/.36),w=u*u*(3-2*u)
      const dz=f?frontSweep(x,y)
        : estate?breakSweep(x,y):tailSweep(x,y)
      const dx=(f?.144:estate?-.092:-.11)*x*w
      const dy=w*(f?-.1-(y<.429?.085:0):estate?(y<.79?.057:0)+(y<.405?.23:0):.137+(y<.408?.27:0))
      const nz=n.getZ(i)/(1+Math.sign(z)*dz*(6*u*(1-u)/.36))
      n.setXYZ(i,n.getX(i)-dx*nz,n.getY(i)-dy*nz,nz)
      p.setZ(i,z+w*dz)
    }
    mesh.geometry.normalizeNormals()
  }
}
