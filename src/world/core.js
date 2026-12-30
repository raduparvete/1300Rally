import {tagged,bindParts} from './propMotion.js'
import * as T from 'three';
import {receiveLamps} from './lamps.js';
import {waterLayer} from './wetMirror.js';

export const TAU = Math.PI * 2;
export const clamp = (x, a=0, b=1) => Math.min(b, Math.max(a, x));
export const mix = (a,b,t) => a+(b-a)*t;
export const smooth = (a,b,t) => {const k = clamp((t-a)/(b-a)); return k*k*(3-2*k)};
export const point = (p,d=0,h=0,r=0) => {
  const x = Math.cos(p.heading), z = Math.sin(p.heading);
  return new T.Vector3(p.x+x*d+z*r, p.y+(p.bank||0)*d+h+(p.slope||0)*r, p.z+z*d-x*r);
};
export const color = (c, l=1) => new T.Color(c).multiplyScalar(l);
export {random,noise} from '../noise.js';
export function geometry(pos,idx,col,uv,norm) {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(col)g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(idx)g.setIndex(idx);
  if(norm)g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  else g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function canvas(w,h,draw,repeat=true) {
  const el=document.createElement('canvas');
  el.width=w;el.height=h;
  const ctx=el.getContext('2d');
  draw(ctx,w,h);
  const tex=new T.CanvasTexture(el);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping;
  return tex;
}

// Road furniture and buildings share one shaded, vertex-coloured mesh per region.
const V=T.Vector3;
const up=new V(0,1,0);
const vector=(v)=>v.isVector3?v:new V(...v);
export class Details {
  constructor(w) {
    this.w=w;this.buckets=new Map();
  }
  bucket(p) {
    const k=Math.floor(p.x/128)*10000+Math.floor(p.z/128);
    if(!this.buckets.has(k))this.buckets.set(k,{pos:[],idx:[],col:[]});
    return this.buckets.get(k);
  }
  face(a,b,c,d,hex,part=this.active) {
    a=vector(a); b=vector(b); c=vector(c);
    const bucket=this.bucket(a), {pos,idx,col}=bucket, i=pos.length/3, h=hex.isColor?hex:color(hex);
    for(const p of d?[a,b,c,vector(d)]:[a,b,c]) {
      pos.push(p.x,p.y,p.z);col.push(h.r,h.g,h.b);
    }
    idx.push(i,i+1,i+2);
    if(d)idx.push(i,i+2,i+3);
    if(part)tagged(bucket,part,i*3,pos.length);
  }
  // Heading is the bearing of the long (depth) axis.
  box(p,width,height,depth,heading,hex) {
    p=vector(p);
    const x=Math.cos(heading), z=Math.sin(heading);
    this.block(p,new V(x,0,z).multiplyScalar(width/2),new V(0,height/2,0),new V(-z,0,x).multiplyScalar(depth/2),hex);
  }
  block(p,x,y,z,hex){
    const c=[];
    for(let i=0;i<8;i++)c.push(p.clone().addScaledVector(x,i&1?1:-1).addScaledVector(y,i&2?1:-1).addScaledVector(z,i&4?1:-1));
    this.face(c[0],c[2],c[3],c[1],hex);
    this.face(c[5],c[7],c[6],c[4],hex);
    this.face(c[1],c[3],c[7],c[5],hex);
    this.face(c[4],c[6],c[2],c[0],hex);
    this.face(c[2],c[6],c[7],c[3],hex);
    this.face(c[4],c[0],c[1],c[5],hex);
  }
  beam(a,b,width,height,hex) {
    a=vector(a);b=vector(b);
    const z=b.clone().sub(a).multiplyScalar(.5);
    const x=new V().crossVectors(up,z).normalize();
    if(x.lengthSq()<.001)x.set(1,0,0);
    const y=new V().crossVectors(z,x).normalize().multiplyScalar(height*.5);
    this.block(a.clone().add(z), x.multiplyScalar(width*.5),y,z,hex);
  }
  finish(after,mirrorRange=123){
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    mat.onBeforeCompile=shader=>receiveLamps(shader,this.w,.64);
    for(const b of this.buckets.values()){
      const mesh=new T.Mesh(geometry(b.pos,b.idx,b.col),mat);
      bindParts(mesh,b);
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.layers.enable(waterLayer);
      after?.(mesh,b);
      this.w.put(mesh,this.w.range,false,mirrorRange);
    }
    this.buckets.clear();
  }
}

// Spatial chunks let the renderer drop scenery behind the car and beyond the fog.
export class Instances {
  constructor(w,g,m,range,chunk,shadows=false,receive=true) {
    Object.assign(this,{w,g,m,range,chunk,shadows,receive});
    this.buckets=new Map();
    this.temp=new T.Object3D();
  }
  add(x,y,z,rx,ry,rz,sx,sy,sz,tint,fit=0) {
    if(this.w.control?.clear(x,z,fit?-.48:.08)){
      if(!fit||sy>.86)return;
      sy*=.16;
    }
    if(this.w.cascade?.clear(x,z,fit?.22:0))return;
    if(this.w.hamlet?.clear(x,z,fit?.22:0))return;
    if(this.w.track.clearView?.(x,z)||this.w.creek?.clear(x,z)||this.w.plots?.clear(x,z)||this.w.valley?.kept(x,z,sy))return;
    const o=this.temp;
    o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');
    o.scale.set(sx,sy,sz);o.updateMatrix();
    const e=o.matrix.elements;
    if(fit) {
      // Fit both crossed cards to the terrain while leaving stems upright.
      // Account for changes of slope within a tuft as well as at its ends.
      const ground=this.w.ground,center=ground(x,z);
      let base=center;
      for(const col of [0,8]){
        const dx=e[col]*fit,dz=e[col+2]*fit;
        const a=ground(x-dx,z-dz), b=ground(x+dx,z+dz);
        const rise=(b-a)*.5;
        if(Math.abs(rise)>sy*1.6)return;
        e[col+1]=rise/fit;
        base=Math.min(base,(a+b)*.5,
          ground(x-dx*.5,z-dz*.5)+rise*.5,ground(x+dx*.5,z+dz*.5)-rise*.5);
      }
      e[13]+=base-center;
    }
    const k=Math.floor(x/this.chunk)*10000+Math.floor(z/this.chunk);
    if(!this.buckets.has(k)) this.buckets.set(k,{m:[],c:[]});
    const b=this.buckets.get(k);
    b.m.push(...e);
    if(tint)b.c.push(tint.r,tint.g,tint.b);
    return true;
  }
  finish(rearShape) {
    for(const b of this.buckets.values()) {
      const o=new T.InstancedMesh(this.g,this.m,b.m.length/16);
      o.instanceMatrix.array.set(b.m);
      if(b.c.length)o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(b.c),3);
      o.castShadow=this.shadows;o.receiveShadow=this.receive;
      o.computeBoundingSphere();
      this.w.put(o,this.range);
      if(rearShape!==undefined)this.w.mirrorDetail?.register(o,rearShape);
    }
    this.buckets.clear();
  }
}
