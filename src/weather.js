import * as T from 'three'
import {random,noise} from './noise.js'
import {clamp} from './stages.js'
import {TreadWake,wakeRate} from './treadWake.js'
import {SideWave} from './sideWave.js'
import {Fumes} from './fumes.js'

// The wakes use low-frequency rolling mist mixed with much smaller flecks.
// Both are born at a wheel and left in world space as the car changes heading.
export function mistField(){
  const n=128,turbulence=new Uint8Array(n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    let f=0,amp=.47
    for(let s=4;s<=128;s*=2){
      f+=amp*noise(i*s/n,j*s/n,s-1)
      amp*=.54
    }
    turbulence[i+j*n]=Math.round(255*clamp(f,0,1))
  }
  const map=new T.DataTexture(turbulence,n,n,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export class Spray {
  constructor(scene,climate,spec){
    // Sun-dried loess and powder snow both hang behind the car as a plume.
    this.plume=!!(climate.loess||climate.winter)
    const count=this.count=(climate.winter?1536:this.plume?1024:512)*(spec.battle?2:1)
    this.flecks=new TreadWake(scene,spec)
    this.quota=new Float64Array(spec.battle?24:4)
    this.climate=climate;this.spec=spec
    this.items=Array.from({length:count},()=>({p:new T.Vector3(),v:new T.Vector3(),up:new T.Vector3(),age:2,burst:false}))
    const geometry=new T.BufferGeometry()
    this.pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
    this.variation=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
    this.plane=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('position',this.pos)
    geometry.setAttribute('motion',this.variation)
    geometry.setAttribute('floorPlane',this.plane)
    this.map=mistField()
    this.uniforms={
      mask:{value:this.map},resolution:{value:600},air:{value:0},
      ...this.flecks.uniforms,
      dust:{value:new T.Color(climate.winter?0xcbd6e7:climate.loess?0xeed6aa:0xb69b77)},
      water:{value:new T.Color(climate.winter?0x9aa3ae:0x98a3a6)},chips:{value:climate.winter?1.05:.36}
    }
    this.wave=new SideWave(this.uniforms)
    this.fumes=new Fumes(scene,this.map,climate)
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:this.uniforms,
      vertexShader:`
        attribute vec4 motion;
        attribute vec4 floorPlane;
        varying vec4 altitude;
        varying float viewDepth;
        varying vec4 roll;
        uniform float resolution;
        void main(){
          float t=motion.x;
          if(t>=1.||motion.w<=0.){
            gl_Position=vec4(0.,0.,2.,1.);gl_PointSize=1.;roll=vec4(0.);
            return;
          }
          vec4 mv=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mv;
          float width=motion.y>0.?motion.y*(.24+2.4*sqrt(t)):-motion.y;
          float pixels=resolution*projectionMatrix[1].y*.5;
          float footprint=pixels*width/max(.14,-mv.z);
          gl_PointSize=clamp(footprint,1.,372.);
          float diameter=gl_PointSize*(-mv.z)/pixels;
          vec3 up=mat3(viewMatrix)*floorPlane.xyz;
          altitude=vec4(up.xy*diameter,floorPlane.w,diameter);
          viewDepth=-mv.z;
          roll=motion;
          roll.w*=smoothstep(.65,3.62,-mv.z)*min(1.,footprint);
        }`,
      fragmentShader:`
        varying vec4 roll;
        uniform sampler2D mask;
        uniform vec3 dust,water;
        uniform float air,chips;
        uniform bool manualDepth;
        uniform vec2 pixels;
        uniform sampler2D resolved;
        varying vec4 altitude;
        varying float viewDepth;
        void main(){
          vec2 uv=gl_PointCoord-.5;
          float r=dot(uv,uv);
          if(r>.25)discard;
          float t=roll.x;
          float alpha=roll.w*(1.-t);
          // A point sprite normally ends at its centre depth. During a
          // water crossing that leaves a stack of horizontal cuts. Taper
          // against scene depth and the bank at the point of emission.
          float height=altitude.z+dot(altitude.xy,vec2(uv.x,-uv.y));
          alpha*=smoothstep(-.012,.025+.31*altitude.w,height);
          if(manualDepth){
            float behind=texture2D(resolved,gl_FragCoord.xy/pixels).a-viewDepth;
            alpha*=smoothstep(.0,.014+.46*altitude.w,behind);
          }
          float wet=step(0.,roll.z);
          vec3 cloud=mix(dust,water,wet);
          if(roll.y<0.){
            alpha*=1.-smoothstep(.046,.249,r);
            cloud=mix(cloud*chips,cloud*1.95,wet);
          }else{
            float k=abs(roll.z);
            vec2 drift=vec2(k*3.1+t*.092,k*1.75-air*.081);
            float turbulent=texture2D(mask,uv*.78+drift).r;
            float fringe=texture2D(mask,uv*1.47+drift.yx).r;
            float shape=1.-smoothstep(0.,.131+.106*turbulent,r);
            alpha*=shape*shape*smoothstep(.22,.79,.64*turbulent+.36*fringe)*(1.-.72*t);
            cloud*=.8+.45*turbulent;
          }
          gl_FragColor=vec4(cloud,alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
    this.mesh=new T.Points(geometry,mat)
    this.mesh.frustumCulled=false;this.mesh.renderOrder=5
    scene.add(this.mesh)
    this.clear()
  }
  clear(){
    this.next=0;this.quota.fill(0);this.spill=0
    this.rand=random(42033)
    this.flecks.clear()
    this.wave.mesh.visible=false
    this.fumes.clear()
    for(const i of this.items)i.age=2
    this.pos.array.fill(0);this.pos.needsUpdate=true
    this.variation.array.fill(0);this.variation.needsUpdate=true
  }
  emit(car,v,index,intensity,liquid,rival=false,lag=0){
    const r=this.rand
    const spec=v.spec??this.spec
    const speed=Math.abs(v.u),sign=Math.sign(v.u)
    const wheel=this.items[this.next++%this.count]
    const side=index<2?-1:1,axle=index%2?-1:1
    const water=v.waterByWheel?.[index]??0
    const rear=axle<0,bit=r()<.165
    const bend=v.wheelDrop?.[index]||0
    const drive=liquid?1:.76
    const wash=v.tyres[index].wash||0
    const splash=1+.42*water+.51*wash
    wheel.rival=rival;wheel.burst=false
    const t=v.tyres[index]
    wheel.p.set(side*(spec.track*.5-(t.inset||0)+.16*r()-.065)-v.v*lag,.064+.073*r()+bend,
      -axle*spec.wheelbase*.5+(t.setback||0)+sign*(.134+.18*r())+v.u*lag)
    wheel.p.applyQuaternion(car.quaternion).add(car.position)
    wheel.up.set(0,1,0).applyQuaternion(car.quaternion)
    wheel.ground=wheel.up.dot(car.position)+bend
    const fling=bit?.65+r()*2.9:.44+r()*1.08
    wheel.v.set((rear?.41:.75)*v.v+side*(.57+r()*fling)*splash,
      (.1+r()**1.5*(bit?3.15:1.35))*splash*drive,
      sign*speed*(bit?.22*r():-.32*r()))
    wheel.v.applyQuaternion(car.quaternion)
    wheel.age=0;wheel.fleck=bit
    wheel.duration=(bit?.21+.23*r():liquid?.46+.45*r():.79+.52*r())
    wheel.size=bit?-(.006+r()**2*.029):(.29+.48*r())*splash
    wheel.wet=(liquid?1:-1)*(.013+r())
    const amount=bit?.15+r()*.25:.061+.085*r()
    wheel.amount=amount*intensity*(rear?1:.65)*Math.min(1.7,splash)
    // Fine, sun-dried soil stays airborne much longer than stone chips.
    // Use slip to feed the higher part of the plume on corner exit.
    if(this.climate.loess&&!liquid&&!bit){
      const rise=clamp(speed/27+Math.abs(v.v)*.11,.22,1.72)
      wheel.duration*=2.38
      wheel.size*=1.38+1.36*rise
      wheel.v.y+=rise*(.75+2.35*r())
      wheel.amount*=1.78+1.07*rise
    }
    // Powder is dragged along in the wake, then rolls out and settles.
    if(this.climate.winter&&!liquid&&!bit){
      const rise=clamp(speed/24+Math.abs(v.v)*.09,.2,1.5)
      wheel.duration*=1.35+.6*rise
      wheel.size*=1.1+1.1*rise
      wheel.v.y+=rise*(.42+1.45*r())
      wheel.amount*=4.1+2.6*rise
    }
    if(rival){
      wheel.amount*=liquid?1.26:this.plume?.52:1
      wheel.duration*=.85
    }
  }
  // The nose digs into a ploughed bank. Snow bursts up over the bonnet and
  // rolls back along the side that hit. It is seen from the seats as well.
  burst(car,v,dt){
    const power=v.plough||0
    if(!this.climate.winter||dt<=0||v.excursion||power<.06){this.spill=0;return}
    const r=this.rand,side=v.ploughSide||1,speed=Math.hypot(v.u,v.v)
    const rate=(50+430*power)*clamp(speed/8,0,1)
    for(this.spill+=dt*rate;this.spill>=1;this.spill--){
      const i=this.items[this.next++%this.count],lag=(this.spill-1)/rate,high=r()**1.35
      i.p.set(side*(.98-1.8*r()**1.6)-v.v*lag,.2+.4*r(),-(1.7+.45*r())+v.u*lag)
      i.p.applyQuaternion(car.quaternion).add(car.position)
      i.up.set(0,1,0).applyQuaternion(car.quaternion)
      i.ground=i.up.dot(car.position)
      i.v.set(v.v*.55+side*(.2+2.7*r()**1.5),(1.1+4.9*high)*clamp(speed/12,.35,1.3)*(.62+.6*power),-v.u*(.5+.62*r()))
      i.v.applyQuaternion(car.quaternion)
      i.age=0;i.fleck=false;i.rival=false;i.burst=true
      i.duration=.85+.95*r()
      i.size=.3+.58*r()+.26*high
      i.wet=-(.013+r())
      i.amount=(.85+.6*r())*clamp(.5+1.1*power,0,1)
    }
  }
  // Share one mist buffer and one draw across the grid. Emission follows
  // each tyre's actual film, slip and load, including airborne wheels.
  trail(car,vehicle,dt,seat=0,density=1){
    if(dt<=0||vehicle.excursion)return
    for(let i=0;i<4;i++){
      const t=vehicle.tyres[i],flow=wakeRate(t,vehicle.film?.water[i])
      const spray=clamp((flow.speed-1.6)/13,0,1)*flow.touch
      const dust=t.snow?flow.powder:clamp(t.loose+flow.sliding*.12,0,1)*(1-t.wet*.9)
      const intensity=(dust+flow.flux)*spray
      if(intensity<=.01)continue
      const k=4*seat+i
      const rate=density*Math.min(87,4.6*flow.speed)*Math.sqrt(intensity)
      this.quota[k]+=dt*rate
      while(this.quota[k]>=1){
        this.quota[k]--
        const water=this.rand()*(dust+flow.flux)<flow.flux
        this.emit(car,vehicle,i,intensity,water,seat>0,this.quota[k]/rate)
      }
    }
  }
  update(car,vehicle,mode,dt,canvas,camera,sun,post,quality,pack=null){
    // Keep a short wake behind the physical contact points, including
    // when the driver cannot see it. Switching to chase or freezing a
    // shot should not erase a wheel splash halfway through its flight.
    const wasHidden=!this.outside
    const outside=this.outside=mode===2||mode===3
    this.mesh.visible=outside||!!pack||this.climate.winter
    this.flecks.update(car,vehicle,dt,camera,canvas.width,canvas.height,sun,post,quality)
    this.wave.update(this.flecks.mesh.parent,vehicle,outside,post)
    if(this.mesh.parent!==this.flecks.mesh.parent){
      this.flecks.mesh.parent.add(this.mesh)
      this.mesh.material.depthTest=!post
    }
    if(!outside)this.flecks.mesh.visible=false
    else if(wasHidden){
      for(const field of [this.flecks.origin,this.flecks.impulse,this.flecks.finish]){
        field.clearUpdateRanges()
        field.needsUpdate=true
      }
    }
    this.uniforms.resolution.value=canvas.height
    this.uniforms.air.value=vehicle?.wiper?.clock??this.uniforms.air.value+dt
    this.trail(car,vehicle,dt)
    this.burst(car,vehicle,dt)
    if(pack)for(let i=0;i<pack.rivals.length;i++){
      const root=pack.rivals[i].root,e=pack.race.entries[i+1]
      if(!root.visible||e.outAt!==null)continue
      const distance=root.position.distanceTo(camera.position)
      if(distance>=95)continue
      const rate=(quality==='low'?.29:.53)*(1-.83*T.MathUtils.smoothstep(distance,20,95))
      this.trail(root,e.vehicle,dt,i+1,rate)
    }
    this.active=false
    const still=this.level??=new T.Quaternion(),local=this.local??=new T.Vector3()
    still.copy(car.quaternion).invert()
    for(let j=0;j<this.count;j++){
      const i=this.items[j]
      if(i.age>=1)continue
      this.active=true
      const dt0=Math.min(dt,(1-i.age)*i.duration)
      i.age=Math.min(1,i.age+dt/i.duration)
      const light=this.plume&&i.wet<0&&!i.fleck
      i.v.multiplyScalar(Math.exp(-dt0*(i.fleck?1.44:light?1.34:1.96)))
      if(i.fleck)i.v.y-=dt0*9.81
      else if(light){
        i.v.x-=dt0*(.68+.21*Math.sin(i.p.z*.12))*this.climate.wind
        i.v.y+=dt0*(this.climate.winter?-.31:.47+.19*Math.sin(i.p.x*.31))
      }else i.v.x+=dt0*.32*this.climate.wind
      let shown=outside||i.rival?i.amount:0
      if(i.burst){
        // The car runs into its own cloud, which parts over the roof.
        local.copy(i.p).sub(car.position).applyQuaternion(still)
        const x=Math.abs(local.x),inside=clamp(1.5-x/.72,0,1)*clamp((2.25-Math.abs(local.z))*3,0,1)
        const roof=local.z<-.75?.92+.55*clamp((local.z+1.5)/.75,0,1):1.47
        if(inside&&local.y<roof)i.v.y+=dt0*46*inside*(roof-local.y)
        shown=i.amount*(outside?1:1-clamp((roof+.1-local.y)*5,0,1)*(local.z>-.95?inside:0))
      }
      i.p.addScaledVector(i.v,dt0)
      this.pos.setXYZ(j,i.p.x,i.p.y,i.p.z)
      this.plane.setXYZW(j,i.up.x,i.up.y,i.up.z,i.p.dot(i.up)-i.ground)
      this.variation.setXYZW(j,i.age,i.size,i.wet,shown)
    }
    this.variation.needsUpdate=this.pos.needsUpdate=this.plane.needsUpdate=true
  }
  // Falling snow, if there is any, shares the layer over the finished picture.
  draw(renderer,camera,depth,snow=null){
    const flakes=snow?.mesh.parent===this.flecks.layer?snow:null
    if(!flakes&&!this.flecks.mesh.visible&&!this.wave.mesh.visible&&!this.fumes.mesh.visible&&!(this.mesh.visible&&this.active))return
    if(!this.uniforms.manualDepth.value)return
    this.uniforms.resolved.value=this.fumes.uniforms.resolved.value=depth
    if(flakes)flakes.uniforms.resolved.value=depth
    renderer.render(this.flecks.layer,camera)
  }
  dispose(){
    this.flecks.dispose()
    this.wave.dispose()
    this.fumes.dispose()
    this.mesh.removeFromParent()
    this.map.dispose()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
