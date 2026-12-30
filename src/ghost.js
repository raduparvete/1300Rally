import * as T from 'three'
import {placeCar} from './photography.js'

export const ghostLayer=2

// A small copy of the actual coachwork. Give the lamps a fine grid so
// the braking signal stays visible. Merge bracket and seal detail more
// aggressively, especially on the truck's double-walled pickup bed.
export function silhouetteGeometry(panels,{wheelRadius:r,tyreWidth=.155,rearTyreWidth=tyreWidth,track,wheelbase,pickup,wild}){
  // Wing, arches and bed add up on the Vârf, so it takes a wider grid.
  const [dark,light]=wild==='varf'?[14,28]:[pickup?18:25,31]
  const pos=[],norm=[],ink=[],indices=[]
  function part(geometry,tone){
    const {position:p,normal:n}=geometry.attributes
    const map=new Map(),vertices=new Uint32Array(p.count),count=[]
    const first=pos.length/3,scale=tone<0?120:tone<.5?dark:light
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const key=Math.round(x*scale)+512*(Math.round(y*scale)+512*Math.round(z*scale))
      let j=map.get(key)
      if(j===undefined){
        j=pos.length/3
        map.set(key,j)
        pos.push(x,y,z);norm.push(n.getX(i),n.getY(i),n.getZ(i))
        ink.push(tone,0)
        count.push(1)
      }else{
        pos[j*3]+=x;pos[j*3+1]+=y;pos[j*3+2]+=z
        norm[j*3]+=n.getX(i);norm[j*3+1]+=n.getY(i);norm[j*3+2]+=n.getZ(i)
        count[j-first]++
      }
      vertices[i]=j
    }
    for(let i=0;i<count.length;i++){
      const k=(i+first)*3
      for(let j=0;j<3;j++)pos[k+j]/=count[i]
      if(Math.hypot(norm[k],norm[k+1],norm[k+2])<1e-5)norm[k+1]=1
    }
    const ids=geometry.index?.array||null,faces=new Set()
    // Ignore any appended shadow-only indices on prepared stage cars.
    const {start,count:span}=geometry.drawRange
    const end=Math.min(start+span,ids?.length||p.count)
    for(let i=start;i<end;i+=3){
      const a=vertices[ids?ids[i]:i],b=vertices[ids?ids[i+1]:i+1],c=vertices[ids?ids[i+2]:i+2]
      if(a===b||a===c||b===c)continue
      // Collapsing opposite sides of a thin pressing can leave two
      // identical triangles. The timing car is drawn double-sided.
      const lo=Math.min(a,b,c),hi=Math.max(a,b,c),mid=a+b+c-hi-lo
      const key=(lo*65536+mid)*65536+hi
      if(faces.has(key))continue
      faces.add(key)
      indices.push(a,b,c)
    }
  }
  for(const panel of panels)part(panel.geometry,panel.tone)
  for(const side of [-1,1])for(const end of [-1,1]){
    const section=end<0?tyreWidth:rearTyreWidth
    for(const [radius,width,tone] of [[r,section-.008,.05],[r*.593,section+.005,.53],[r*.216,section+.022,.88]]){
      const disk=new T.CylinderGeometry(radius,radius,width,28).rotateZ(Math.PI/2).translate(side*track*.5,r,end*wheelbase*.5)
      const from=ink.length
      part(disk,tone)
      for(let i=from+1;i<ink.length;i+=2)ink[i]=1
      disk.dispose()
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  geo.setAttribute('ink',new T.Float32BufferAttribute(ink,2))
  geo.setIndex(indices)
  geo.normalizeNormals()
  geo.computeBoundingSphere()
  geo.boundingSphere.radius+=.42
  return geo
}

const vert=`
  uniform vec4 chassis;
  uniform vec3 hub;
  attribute vec2 ink;
  varying vec3 vNormal, vEye;
  varying float tone;
  mat2 rotate2(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  void main(){
    vec3 p=position,n=normal;
    if(ink.y==0.){
      p.y-=hub.z;
      mat2 bank=rotate2(-chassis.x),slope=rotate2(chassis.y);
      p.xy=bank*p.xy;
      n.xy=bank*n.xy;
      p.yz=slope*p.yz;
      n.yz=slope*n.yz;
      p.y+=hub.z+chassis.z;
    }else if(p.z<0.){
      vec2 pivot=vec2(sign(p.x)*hub.x,-hub.y);
      p.xz=rotate2(chassis.w)*(p.xz-pivot)+pivot;
      n.xz=rotate2(chassis.w)*n.xz;
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vEye=-mv.xyz;
    vNormal=normalMatrix*n;
    tone=ink.x;
    gl_Position=projectionMatrix*mv;
  }`
const paint=`
  uniform float fade,stopLight;
  varying vec3 vNormal,vEye;
  varying float tone;
  void main(){
    vec3 n=normalize(vNormal);
    vec3 eye=normalize(vEye);
    float rim=pow(1.-clamp(abs(dot(n,eye)),0.,1.),2.);
    float light=.61+.34*dot(n,normalize(vec3(.23,.94,.18)));
    vec3 base=mix(vec3(.04,.089,.147),vec3(.69,1.15,1.47),max(tone,0.));
    vec3 colour=base*light+vec3(.43,.81,1.1)*rim;
    float alpha=.4+.38*rim;
    if(tone<0.){
      colour=vec3(1.,.052,.008)*(.74+stopLight*4.4);
      alpha=.51+stopLight*.39;
    }
    gl_FragColor=vec4(colour,fade*alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export function ghostFade(metres){
  return T.MathUtils.smoothstep(metres,3.8,10.2)*(1-T.MathUtils.smoothstep(metres,65,108))
}

export class Ghost{
  constructor(exterior,spec){
    const {panels,ride}=exterior.silhouette()
    this.geometry=silhouetteGeometry(panels,spec)
    const uniforms=this.uniforms={
      hub:{value:new T.Vector3(spec.track*.5,spec.wheelbase*.5,ride)},
      chassis:{value:new T.Vector4()},fade:{value:0},stopLight:{value:0}
    }
    const root=this.root=new T.Group()
    root.name='Personal best'
    root.visible=false
    // Draw only the frontmost surface of the car once. Overlapping trim
    // and rear glass should never darken the ghost or obscure the corner.
    for(const depth of [true,false]){
      const material=new T.ShaderMaterial({
        uniforms,vertexShader:vert,fragmentShader:depth?'void main(){gl_FragColor=vec4(0.);}':paint,
        side:T.DoubleSide,transparent:true,forceSinglePass:true,
        depthWrite:depth,colorWrite:!depth,depthFunc:depth?T.LessEqualDepth:T.EqualDepth
      })
      const mesh=new T.Mesh(this.geometry,material)
      mesh.renderOrder=depth?11:12
      mesh.layers.set(ghostLayer)
      root.add(mesh)
    }
  }
  update(vehicle,pose){
    const alpha=pose?ghostFade(pose.s-vehicle.s):0
    this.root.visible=alpha>0
    if(!alpha)return
    placeCar(this.root,pose,vehicle.track)
    this.uniforms.fade.value=alpha
    this.uniforms.chassis.value.set(pose.roll,pose.pitch,pose.heave,pose.steer)
    this.uniforms.stopLight.value=Math.min(1,pose.brake*2.7)
  }
  dispose(){
    this.root.removeFromParent()
    this.geometry.dispose()
    this.root.children.forEach(o=>o.material.dispose())
  }
}
