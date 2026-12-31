import {fitSurfaces} from './surfaceFiles.js'
import {CarCache} from './carCache.js'
import {graphicsContext} from './boot.js'
import {DrivingMirrors} from './rearview.js'
import {GaragePanels} from './garagePanels.js'
import {doorStations} from './doorDamage.js'
import {engineShot} from './inspection.js'
import {lightWorkshop} from './workshopLight.js'
import {followFall,liftEye} from './fieldCamera.js'
import {ChaseClearance} from './chaseClearance.js'
import {CrashEffects} from './fragments.js'
import {perch,shoulderView,insideMode,driverEye} from './drivingViews.js'
import {moveEye,onboardMotion} from './onboardMotion.js'
import {windscreenBand} from './visibility.js'
import * as T from 'three'
import {lightingMap} from './lightingMap.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { spectatorLibrary } from './world/spectatorView.js'
import { createWorld } from './world/index.js'
import {warmUp} from './warmUp.js'
import {inSteps,rest} from './steps.js'
import { loadRange } from './world/relief.js'
import { stoneLibrary } from './world/stone.js'
import { woodLibrary } from './world/forestry.js'
import { yardLibrary } from './world/yards.js'
import { crownLibrary } from './world/conifers.js'
import { Spray } from './weather.js'
import { Tailpipe } from './tailpipe.js'
import { Drizzle } from './rain.js'
import { Snowfall } from './world/winter/snowfall.js'
import { SnowAir } from './world/winter/snowAir.js'
import { LensBloom } from './lenses.js'
import { TitleScene } from './title.js'
import { Optics,FogLens,DirectPass } from './optics.js'
import { clamp } from './stages.js'
import { treadLook } from './tyreSets.js'
import { localWeather,sunVector } from './climate.js'
import { roofAt } from './surface.js'
import { Daylight,shadowWindow } from './daylight.js'
import { rearStudy,frameSubject,placeCar } from './photography.js'
import { Still } from './still.js'
import { RallyDirector } from './director.js'
import { replayReader,ticksPerSecond } from './replay.js'
import { FrameBudget,outputSize,samplingPlan,samplingSupport } from './graphics.js'
import { Ghost,ghostLayer } from './ghost.js'
import {RoadsideProbe,reflectionLayer} from './world/probe.js'
import {shadeLoose} from './world/vehicleShadows.js'
import {setSunDisc,shadowKind} from './world/shadow.js'

const V=T.Vector3
function lights(scene,garage=false){
  const sun=new T.DirectionalLight(garage?0xffefda:0xffe6be,garage?2.45:2.55)
  sun.position.set(-90,120,65)
  const l=garage?4:40
  Object.assign(sun.shadow.camera,{near:1,far:garage?16:300,left:-l,right:l,top:l,bottom:-l})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.setScalar(garage?1536:2048)
  sun.shadow.normalBias=garage?.0019:.66*(2*l/sun.shadow.mapSize.x)
  sun.shadow.bias=garage?-.000004:-.000037
  setSunDisc(sun,garage?.026:.006)
  sun.castShadow=true
  scene.add(sun,sun.target,new T.HemisphereLight(0xfffbef,0x8c8172,garage?1.03:1.55))
  return sun
}
const maps={bicaz:'/env/fields.hdr',dobrogea:'/env/steppe.hdr',balea:'/env/rainfront.hdr',
  santa:'/env/autumn.hdr',apuseni:'/env/fields.hdr',transalpina:'/env/fields.hdr',sighisoara:'/env/rainfront.hdr',vidraru:'/env/fields.hdr',costila:'/env/steppe.hdr',poiana:'/env/steppe.hdr'}
const cache=new Map()
function lighting(id){
  if(!cache.has(id)){
    cache.set(id,lightingMap(maps[id]).then(tex=>{
      tex.mapping=T.EquirectangularReflectionMapping
      return tex
    }))
  }
  return cache.get(id)
}
function studio(environment){
  const scene=new T.Scene()
  scene.environment=environment;scene.environmentIntensity=.72
  scene.background=new T.Color('#293039')
  scene.fog=new T.FogExp2(0x252a30,.026)
  const key=scene.userData.key=lights(scene,true);key.position.set(-3,6,-3)
  const rim=scene.userData.rim=new T.DirectionalLight(0xcfe8ff,3.8)
  rim.position.set(1,1,1.8);scene.add(rim)
  const lift=scene.userData.lift=new T.Group()
  scene.add(lift)
  const service=scene.userData.service=new T.DirectionalLight(0xfff2d9,1.16)
  service.position.set(1,-2,-3)
  service.visible=false
  scene.add(service)
  const concrete=new T.MeshStandardMaterial({color:0x32383b,metalness:.08,roughness:.71})
  const footprint=scene.userData.footprint=new T.Vector2()
  scene.userData.hull=new T.Vector4()
  concrete.onBeforeCompile=shader=>{
    shader.uniforms.axles={value:footprint}
    shader.vertexShader='varying vec2 bay;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      bay=position.xy;
      #include <begin_vertex>
    `)
    shader.fragmentShader='varying vec2 bay;uniform vec2 axles;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
      vec2 side=abs(bay);
      vec2 tyre=side-axles;
      vec2 patchDistance=max(abs(tyre)-vec2(.061,.079),0.);
      float contact=dot(patchDistance*vec2(23.,10.),patchDistance*vec2(23.,10.));
      vec2 skirt=max(side-vec2(.584,1.58),0.)*vec2(2.51,1.68);
      float dark=exp(-dot(skirt,skirt));
      float shade=exp(-dot(tyre,tyre)*15.9);
      float occlusion=(1.-.84*dark)*(1.-.85*shade)*(1.-.99*exp(-contact));
      outgoingLight*=occlusion;
      #include <opaque_fragment>
    `)
  }
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),concrete)
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;lift.add(floor)
  for(const r of [2.78,2.82]){
    const ring=new T.Mesh(new T.RingGeometry(r,r+.011,140),new T.MeshBasicMaterial({color:0xc2cbca,transparent:true,opacity:.22}))
    ring.rotation.x=-Math.PI/2;ring.position.y=.003;lift.add(ring)
  }
  return scene
}

// A level orthographic camera sees the floor edge-on. Draw the contact
// gradient on the rear cyclorama without skewing the measured profile.
function backdrop(){
  const uniforms={halfSpan:{value:1.22},extent:{value:2.17}}
  const material=new T.ShaderMaterial({
    uniforms,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 at;
      void main(){
        at=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 at;
      uniform float halfSpan,extent;
      void main(){
        float u=abs(at.x);
        float y=at.y;
        float floorLight=1.-smoothstep(.0,.38,y);
        float glow=exp(-.27*at.x*at.x-.74*(y-.74)*(y-.74));
        float contact=exp(-pow(abs(u-halfSpan)/.205,2.)-pow(abs(y)/.024,2.));
        float shade=exp(-pow(u/extent,4.)-pow(abs(y)/.064,2.));
        vec3 c=vec3(.018,.024,.033)+glow*vec3(.058,.071,.085)+floorLight*.036;
        gl_FragColor=vec4(c*(1.-.86*shade)*(1.-.96*contact),1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(80,40),material)
  mesh.visible=false
  mesh.renderOrder=-2
  return mesh
}

export class RallyRenderer {
  constructor(canvas,light=false,preset='auto',resolution='auto',antialias='auto'){
    const context=graphicsContext(canvas,light)
    const r=this.r=new T.WebGLRenderer({canvas,context,alpha:true})
    fitSurfaces(r)
    this.maxSide=Math.min(8192,r.capabilities.maxTextureSize,context.getParameter(context.MAX_RENDERBUFFER_SIZE))
    this.light=light
    r.autoClear=false;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.05
    r.shadowMap.enabled=true;r.shadowMap.type=shadowKind
    this.cam=new T.PerspectiveCamera(63,1,.13,1500)
    this.cam.layers.enable(ghostLayer)
    this.support=samplingSupport(context,r.extensions.has('EXT_color_buffer_float'))
    this.direct=new DirectPass(this.support.hdr)
    this.mirrors=new DrivingMirrors(this.support.hdr)
    const pm=new T.PMREMGenerator(r), room=new RoomEnvironment()
    this.studio=studio(pm.fromScene(room,.032).texture)
    this.wall=backdrop()
    this.studio.add(this.wall)
    this.ready=light?Promise.resolve():lighting('santa').then(t=>{this.env=t})
    this.title=new TitleScene(this.direct)
    pm.dispose();room.dispose()
    this.fleet=new CarCache(light?1:3)
    this.probe=new RoadsideProbe()
    this.budget=new FrameBudget()
    this.orbit=0;this.orbitY=0;this.zoom=1;this.frame=0
    this.drag=null;this.lastInteraction=-10
    canvas.addEventListener('pointerdown',e=>{
      if(!this.garage)return
      if(this.fixed&&this.fixed!==4&&this.fixed<6)this.setAngle(0,true)
      this.drag=[e.clientX,e.clientY]; canvas.setPointerCapture(e.pointerId)
    })
    canvas.addEventListener('pointermove',e=>{
      if(!this.drag)return
      if(this.fixed>=6){
        const sign=this.fixed===7?-1:1
        this.orbit+=(e.clientX-this.drag[0])*.008*sign
        this.orbitY=clamp(this.orbitY+(e.clientY-this.drag[1])*.006,-.59,.48)
      }else if(this.fixed===4){
        this.orbit=clamp(this.orbit+(e.clientX-this.drag[0])*.002,-.5,.5)
        this.orbitY=clamp(this.orbitY+(e.clientY-this.drag[1])*.002,-.33,.32)
      }else{
        this.orbit+=(e.clientX-this.drag[0])*.009;this.orbitY=clamp(this.orbitY+(e.clientY-this.drag[1])*.007,-.23,.77)
      }
      this.drag=[e.clientX,e.clientY];this.lastInteraction=performance.now()/1000
    })
    canvas.addEventListener('lostpointercapture',()=>{this.drag=null})
    canvas.addEventListener('wheel',e=>{
      if(this.garage){e.preventDefault();this.zoom=clamp(this.zoom+e.deltaY*.00082,this.fixed>=6?.38:.74,1.37)}
    },{passive:false})
    this.resize(preset,null,resolution,antialias)
  }
  resize(preset=this.preset,frame=null,resolution=this.resolution,antialias=this.antialias){
    this.preset=preset
    this.resolution=resolution
    this.antialias=antialias
    this.aa=samplingPlan(this.support,preset,antialias)
    this.optics?.configure(this.aa)
    this.direct.configure(this.aa.direct)
    this.budget.reset()
    const quality=preset==='auto'?'high':preset
    if(quality!=='high')this.optics?.release()
    this.fogLens?.sceneBuffer.setSize(1,1)
    const width=frame?.width??innerWidth,height=frame?.height??innerHeight
    this.quality=quality;this.aspect=Math.max(1,width)/Math.max(1,height)
    // Clip export supplies exact dimensions and restores this.resolution
    // when it returns to the replay. Never apply the device scale twice.
    const size=frame??outputSize(width,height,window.devicePixelRatio,quality,resolution,this.maxSide)
    this.r.setSize(size.width,size.height,false)
    this.cam.aspect=this.aspect;this.cam.updateProjectionMatrix()
    this.title.quality=quality
    this.title.dirty=true
    this.cockpit?.resize(this.aspect)
    this.r.shadowMap.enabled=quality!=='low'
  }
  async setCar(car){
    if(this.car===car)return
    const [pair]=await Promise.all([this.fleet.load(car),this.ready])
    const [exterior,cockpit]=pair
    this.ext?.loose?.clear()
    this.ext?.loose?.removeFromParent()
    this.ext?.root.removeFromParent()
    this.ghost?.dispose()
    this.ghost=null
    if(this.title.exterior===this.ext){
      this.title.exterior=null
      this.title.model=null
    }
    this.fleet.select(car,pair)
    this.ext=exterior;this.cockpit=cockpit;this.car=car
    this.cockpit.bindExterior?.(exterior)
    this.cockpit.scene.environment=this.env
    this.cockpit.scene.environmentIntensity=.48
    this.cockpit.resize(this.aspect)
    this.cockpit.setMirror(this.mirrors.centre.target.texture,this.mirrors.door.target.texture)
  }
  async cover(){
    this.fogLens?.sceneBuffer.setSize(1,1)
    if(this.light){
      this.showroom()
      this.garage=false
      this.title.dirty=true
      return
    }
    this.garage=false
    this.ext.fitTyres?.()
    if(this.support.hdr)this.optics??=new Optics(this.aa)
    await this.title.show(this.r,this.ext,this.car,this.env,this.optics,this.quality)
  }
  drawCover(dt,raised=false){
    if(raised!==!!this.title.raised){
      this.title.raised=raised
      this.title.dirty=true
    }
    if(!this.light)return this.title.draw(this.r,this.aspect,dt)
    // Same driveable car, without allocating a second world for the menu.
    if(!this.title.dirty&&!this.title.photo)return
    const cam=this.coverCam??=new T.PerspectiveCamera(26,1,.05,30)
    const a=this.aspect,wide=a>1.05
    const length=this.car.pickup?7.54:6.88
    cam.position.set(-5.09,1.52,-8.19)
    cam.lookAt(0,.68,0)
    cam.fov=2*T.MathUtils.radToDeg(Math.atan(Math.max(wide?length/a:5.54/a,3.98)/19.35))
    cam.setViewOffset(a,1,wide?-.178*a:-.015*a,wide?.032:raised?.04:-.11,a,1)
    this.studioFrame(cam)
    this.title.dirty=this.title.photo=false
  }
  still(){
    return new Still(!!this.optics&&this.quality==='high')
  }
  director(tape){
    return new RallyDirector(tape,this.world)
  }
  // Restore spray and contact marks from a brief run-up to the requested
  // instant. No rendered frames are needed to lay down the tyre tracks.
  preroll(tape,end,reader=replayReader(tape)){
    this.frame=0
    this.chaseHeading=null
    this.spray.clear()
    this.world.paths?.clear()
    // Transport and export pass their own independent reader. The final
    // warm-up step is also the first picture, even after a recovery.
    const car=new T.Object3D()
    // Ghost transforms prime every tyre plume without moving a live mesh
    // or committing six animated bodies for each warm-up sample.
    const warm=tape.battle?{rivals:Array.from({length:5},()=>({root:new T.Object3D()}))}:null
    const start=Math.max(end-ticksPerSecond*(warm?1.3:3),tape.start,tape.cuts.findLast(t=>t<=end)??0)
    const post=!!this.optics&&this.quality==='high'
    let last=start
    for(let i=start;i<=end;i=Math.min(end,i+(end-i>144?10:4))){
      const v=reader.atTick(i)
      if(warm){
        warm.race=reader.field
        this.world.paths.field(warm.race)
        for(let j=0;j<5;j++)placeCar(warm.rivals[j].root,warm.race.entries[j+1].vehicle)
      }else this.world.paths?.update(v.s,v.view)
      if(i>end-156){
        placeCar(car,v)
        this.spray.update(car,v,0,(i-last)/ticksPerSecond,this.r.domElement,this.cam,this.sunVector,post,this.quality,warm)
      }
      if(i===end)break
      last=i
    }
    this.spray.flecks.uniforms.drift.value.set(0,0,0)
  }
  prepareStudio(){
    if(this.light)return
    return this.workshopLight??=lightWorkshop(this.studio).catch(e=>{
      console.warn('Using the neutral inspection lights',e)
    })
  }
  showroom(keepAngle=false){
    this.garage=true
    if(!keepAngle||(this.fixed===8&&!this.car.estate&&!this.car.pickup)){
      this.panels=new GaragePanels()
      this.fixed=0;this.orbit=-.82;this.orbitY=.015;this.zoom=1;this.pan=0
    }
    // Another car or colour rolls in with its doors shut.
    this.panels.setDoors(doorStations(this.car.dynamics).length>1?[0,1,2,3]:[0,2])
    this.ext.setFinish?.()
    this.ext.fitTyres?.()
    this.lastInteraction=performance.now()/1000
    this.studio.add(this.ext.root)
    this.studio.userData.footprint.set(this.car.dynamics.track/2,this.car.dynamics.wheelbase/2)
    const {halfWidth,halfLength,tyreWidth,rearTyreWidth=tyreWidth}=this.car.dynamics
    const bounds=this.ext.root.userData.shutterBounds
    this.studio.userData.hull.set(halfWidth,halfLength,bounds?(bounds.w+bounds.z)*.5:0,rearTyreWidth)
    this.ext.root.visible=true;this.ext.root.position.set(0,-.002,0);this.ext.root.rotation.set(0,0,0)

    this.ext.update({...this.panels.pose,steer:this.fixed?0:.12,occupied:false})
    this.drawGarage(0)
  }
  setAngle(angle,keep=false){
    this.fixed=angle
    this.panels.select(angle)
    this.pan=0
    if(!keep)this.orbit=angle===6&&this.car.electric?-.48:[-.82,0,-Math.PI*.5,Math.PI,0,Math.PI-25.6979*Math.PI/180,2.52,Math.PI*.5,Math.PI+.248][angle]
    this.orbitY=keep?-.145:0
    this.zoom=1
    this.lastInteraction=performance.now()/1000
    this.ext.update({...this.panels.pose,steer:0,occupied:false})
    document.querySelectorAll('.angles button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.act==='angle:'+angle)))
  }
  // The setup screen keeps the figures on one side and the car on the
  // other. It looks along the front tyre, or back at the whole stance.
  openBench(close){
    this.showroom()
    this.fixed=9
    this.orbit=this.orbitY=0
    this.closeUp=+close
  }
  drawBench(dt,state,close,look){
    this.closeUp+=(+close-this.closeUp)*(1-Math.exp(-dt*4.2))
    this.ext.fitTyres?.(look)
    this.drawGarage(dt,state)
  }
  benchView(state){
    const cam=this.benchCamera??=new T.PerspectiveCamera(30,1,.05,40)
    const {track,wheelbase}=this.car.dynamics
    const f=this.closeUp*this.closeUp*(3-2*this.closeUp),mix=(a,b)=>a+(b-a)*f
    const wide=this.aspect>1.05,fit=wide?Math.max(1,1.78/this.aspect):mix(1.2,.94)/this.aspect
    const bearing=mix(-1.06,-.79)+this.orbit,rise=clamp(mix(.075,.13)+this.orbitY,.012,1.2)
    const distance=mix(this.car.pickup?9.5:8.75,2.72)*fit*this.zoom
    const aim=new V(mix(0,-track*.5-.02),mix(.56,.34),mix(.05,-wheelbase*.5+.04))
    this.ext.update({...state,...this.panels.pose,occupied:false})
    cam.position.set(Math.sin(bearing)*Math.cos(rise),Math.sin(rise),-Math.cos(bearing)*Math.cos(rise)).multiplyScalar(distance).add(aim)
    cam.lookAt(aim)
    cam.aspect=this.aspect
    cam.setViewOffset(this.aspect,1,wide?-mix(.207,.184)*this.aspect:-mix(.075,.05)*this.aspect,wide?mix(.092,.078):mix(.283,.29),this.aspect,1)
    cam.updateProjectionMatrix()
    this.studioFrame(cam)
  }
  // Put the car back on the stage it was taken from.
  leaveStudio(){
    this.garage=false
    this.chaseHeading=null;this.frame=0
    this.scene.add(this.ext.root)
  }
  studioFrame(cam){
    this.studio.userData.floorLight?.(this.r,cam,this.quality,this.ext.root,this.panels.pose,this.fixed===9)
    if(this.optics&&this.quality==='high'){
      this.r.clear()
      this.optics.drawInterior(this.r,this.studio,cam,true)
    }else this.direct.draw(this.r,this.studio,cam)
  }
  serviceView(state){
    const engine=this.fixed===6
    const cam=this.serviceCamera??=new T.PerspectiveCamera(42,1,.022,30)
    const a=this.orbit
    const pose=this.panels.pose,open=pose.open
    this.ext.update({...state,...pose,underside:!engine,occupied:false})
    cam.aspect=this.aspect
    const target=new V(.02,.261,.052+this.pan)
    cam.up.set(0,1,0)
    if(engine){
      const shot=engineShot(this.car,{orbit:a,orbitY:this.orbitY,zoom:this.zoom,pan:this.pan,open,aspect:this.aspect})
      cam.position.set(...shot.position)
      target.set(...shot.target)
    }else{
      const elev=clamp(1.32+this.orbitY,.69,1.555),bearing=a-Math.PI
      const distance=Math.max(3.82,(this.car.pickup?7.88:7.27)/this.aspect)*this.zoom,radius=distance*Math.cos(elev)
      cam.position.set(Math.sin(a)*radius,-distance*Math.sin(elev),-Math.cos(a)*radius).add(target)
      cam.up.set(Math.sin(bearing),0,-Math.cos(bearing))
    }
    cam.lookAt(target)
    cam.setViewOffset(this.aspect*1000,1000,(engine?-27:this.aspect>1.3?-62:-38)*this.aspect,engine?6:9,this.aspect*1000,1000)
    cam.updateProjectionMatrix()
    this.studioFrame(cam)
  }
  cargoView(){
    const cam=this.cargoCamera??=new T.PerspectiveCamera(42,1,.022,30)
    const pose=this.panels.pose,open=pose.gate
    this.ext.update({...pose,occupied:false})
    cam.aspect=this.aspect
    // At full framing keep the lid visible. As we get closer the target
    // follows the opening down to the load floor, clear of the controls.
    const detail=clamp((1-this.zoom)*1.95,0,1)*open
    const truck=this.car.pickup
    const a=this.orbit,elevation=truck?clamp(.61+.174*detail+this.orbitY,.08,1.344):clamp(.17+.084*detail+this.orbitY,-.12,.555)
    const distance=(truck?3.46+.085*open:3.69-.08*open)*Math.max(1,1.38/this.aspect)*this.zoom
    const radius=distance*Math.cos(elevation)
    const target=truck?new V(this.pan,.913-.146*detail,1.442+.067*open):
      new V(this.pan,.978+.114*open-.298*detail,1.726+.068*detail)
    cam.position.set(Math.sin(a)*radius,distance*Math.sin(elevation),-Math.cos(a)*radius).add(target)
    cam.lookAt(target)
    cam.updateProjectionMatrix()
    this.studioFrame(cam)
  }
  drawGarage(dt,state=null){
    // A door on the car's right is on the left when seen from the front.
    const across=this.fixed===4?.75*Math.cos(this.orbit):-.6*Math.cos(this.orbit)
    const moving=this.panels.advance(dt,(cue,side=0)=>this.garageSound?.(cue,side*across))
    const {key,rim,lift,photo,room,neutral}=this.studio.userData
    const engine=this.fixed===6,below=this.fixed===7
    this.studio.environmentIntensity=below?.36:engine?.42:.653
    key.position.set(...(below?[-2,-3.6,.6]:engine?[-1.8,4,1.3]:[-3,6,-3]))
    key.intensity=below?3.5:engine?2.36:2.45
    rim.intensity=below?.43:engine?1.35:3.64
    lift.visible=!below
    this.studio.userData.service.visible=this.fixed===7
    this.wall.visible=this.fixed>0&&this.fixed<4
    if(room){
      lift.visible=false
      room.visible=!below&&!this.wall.visible
      this.studio.environment=room.visible?photo:neutral
      if(room.visible){
        this.studio.environmentIntensity=engine?.93:.968
        key.position.set(3.92,5.61,-2.36)
        key.intensity=engine?2.16:1.88
        rim.position.set(-2.51,1.78,3.54)
        rim.intensity=engine?1.52:.88
      }else rim.position.set(1,1,1.8)
    }
    if(this.fixed===9){
      // The windows are behind this side of the car. A lamp on a stand
      // ahead of the wing shows the tread.
      key.position.set(-2.7,3.1,-4.3)
      key.intensity=2.05;rim.intensity=.7
      return this.benchView(state)
    }
    if(this.fixed===8){
      key.position.set(-2.12,1.79,4.3)
      key.intensity=1.58;rim.intensity=.61
      return this.cargoView()
    }
    if(this.fixed>=6)return this.serviceView(state)
    if(moving)this.ext.update({...this.panels.pose,steer:0,occupied:false})
    if(this.fixed===5){
      const shot=this.bootView??=rearStudy()
      const cam=this.cam
      shot.place(cam,this.ext.root)
      const adapt=Math.min(1,this.aspect/.99)*(this.car.livery.family==='m461'?.81:this.car.estate?.923:this.car.pickup?.845:this.car.rearEngine?1.04:1)
      cam.fov=2*Math.atan(Math.tan(cam.fov*Math.PI/360)*this.zoom/adapt)*180/Math.PI
      cam.aspect=this.aspect
      cam.updateProjectionMatrix()
      this.studioFrame(cam)
      return
    }
    if(this.fixed===4){
      const car=this.cockpit
      const c=this.inside??=new T.PerspectiveCamera(48,1,.022,6)
      c.position.set(.244,.152,.55)
      c.rotation.set(-.468+this.orbitY,this.orbit,0,'YXZ')
      c.fov=clamp(2*Math.atan(.696/this.aspect)*180/Math.PI,43.5,78)*this.zoom
      c.aspect=this.aspect;c.updateProjectionMatrix()
      car.scene.environment=photo??this.env
      car.scene.environmentIntensity=.51
      car.scene.background=car.scene.environment
      car.scene.backgroundBlurriness=photo?.052:.026
      car.scene.backgroundIntensity=photo?.39:.64
      car.scene.environmentRotation.y=0
      car.lightCabin?.(key.position,1.66,key.color,1.32)
      car.update({steeringAngle:.274,shake:0,doors:this.panels.pose.doors})
      car.mirror.visible=false
      if(car.outside)car.outside.visible=false
      if(this.optics&&this.quality==='high'){
        this.r.clear()
        this.optics.drawInterior(this.r,car.scene,c)
      }else this.direct.draw(this.r,car.scene,c)
      car.mirror.visible=true
      if(car.outside)car.outside.visible=true
      car.scene.background=null
      return
    }
    if(this.fixed){
      const ims=this.car.livery.family==='m461',truck=this.car.pickup,loaded=this.car.livery?.kegs,profile=this.fixed===2
      const width=profile?(this.car.electric?5.02:ims?6.42:loaded?6.06:truck?5.72:5.4):2.55
      const h=Math.max(ims?3.81:loaded?2.98:truck?2.54:2.35,width/this.aspect)*this.zoom
      const x=h*this.aspect*.5
      const shift=profile&&loaded?-.134*x:0
      const c=this.ortho??=new T.OrthographicCamera()
      Object.assign(c,{left:shift-x,right:shift+x,top:h*.5,bottom:-h*.5,near:.1,far:16})
      c.position.set(Math.sin(this.orbit)*6,this.car.electric?.765:ims?1.212:loaded?.91:truck?.768:.68,-Math.cos(this.orbit)*6)
      c.lookAt(0,c.position.y,0);c.updateProjectionMatrix()
      this.wall.quaternion.copy(c.quaternion)
      this.wall.position.set(-Math.sin(this.orbit)*4,.0,Math.cos(this.orbit)*4)
      const {halfSpan,extent}=this.wall.material.uniforms
      halfSpan.value=(this.fixed===2?this.car.dynamics.wheelbase:this.car.dynamics.track)*.5
      extent.value=this.fixed===2?(truck?2.413:this.car.rearEngine?2.022:2.16):1.02
      // Keep glass and chrome in linear light for all manual choices,
      // even if the canvas happens to have the requested sample count.
      const target=this.quality==='high'&&this.aa.mode!=='auto'?this.optics?.prepareStudioBuffer():null
      this.direct.draw(this.r,this.studio,c,false,target)
      return
    }
    if(!this.drag&&performance.now()/1000-this.lastInteraction>4)this.orbit+=dt*.10
    const a=this.orbit,theta=.19+this.orbitY
    const cam=this.cam, d=(this.car.electric?6.78:this.car.livery.family==='m461'?9.12:this.car.pickup?8.405:this.car.rearEngine?7.41:7.8)*Math.max(1,1.53/this.aspect)*this.zoom
    cam.position.set(Math.sin(a)*d*Math.cos(theta),.84+Math.sin(theta)*d,-Math.cos(a)*d*Math.cos(theta))
    cam.fov=30;cam.lookAt(0,this.car.electric?.74:this.car.livery.family==='m461'?1.091:this.car.pickup?.632:.55,0);cam.updateProjectionMatrix()
    this.studioFrame(cam)
  }
  // `at` hears how far the work has come, from 0 to 1, by the time it takes.
  async race(track,climate=localWeather(track),at=()=>{}){
    this.garage=false;this.chaseHeading=null;this.frame=0
    // The Medium title scene also uses the full lighting path.
    if(this.quality!=='high')this.optics?.release()
    this.budget.reset()
    if(this.track!==track||this.climate!==climate){
      this.climate=climate
      this.track=null
      this.world?.dispose?.()
      this.sun?.shadow.dispose()
      this.crash?.dispose()
      this.spray?.dispose();this.drizzle?.dispose();this.halos?.dispose()
      const scene=this.scene=new T.Scene()
      const forest=track.id==='santa'
      scene.fog=new T.FogExp2(climate.fog,climate.density)
      if(track.winter)scene.fog.color=new SnowAir(climate.fog,this.r)
      scene.background=scene.fog.color
      const [lightMap,elevation,stones,wood,trees,yards,faces]=await Promise.all([
        this.light?this.studio.environment:lighting(track.id==='brasov'?'balea':track.id==='berca'?'dobrogea':track.id),loadRange(track),stoneLibrary(),forest?woodLibrary():null,
        crownLibrary(),track.id==='apuseni'?yardLibrary():null,track.layby?null:spectatorLibrary()
      ])
      at(.3)
      scene.environment=lightMap
      this.cam.far=elevation?4600:1500
      this.mirrorFar=elevation?4600:380
      scene.environmentIntensity=climate.environment
      this.cockpit.scene.environment=scene.environment
      this.cockpit.scene.environmentIntensity=.24
      this.sun=lights(scene)
      this.sun.intensity=climate.sun
      this.sun.color.set(climate.sunColor)
      this.sunVector=new V(...sunVector(track))
      const bounce=scene.children.find(o=>o.isHemisphereLight)
      bounce.layers.enable(reflectionLayer)
      this.sun.layers.enable(reflectionLayer)
      bounce.color.set(climate.sky)
      bounce.groundColor.set(climate.ground)
      bounce.intensity=climate.bounce
      if(this.support.hdr)this.optics??=new Optics(this.aa)
      this.illumination=new Daylight(track,climate,scene,this.sun,bounce)
      this.world=await createWorld(scene,track,this.illumination.live,{survey:elevation,stones,wood,trees,yards,faces,at:done=>at(.3+.5*done)});this.track=track
      this.aimSun=shadowWindow(this.sun,this.sunVector,this.world.shadowCentre)
      this.roadAhead=new V()
      // Image decoding finishes before the timed countdown begins.
      await this.world.ready
      at(.8)
      await this.world.prepare(this.r)
      at(.82)
      await rest()
      this.spray=new Spray(scene,this.illumination.live,this.car.dynamics)
      this.crash=new CrashEffects(scene,this.world)
      this.halos=null
      this.drizzle=climate.winter?new Snowfall(scene,climate,track,this.world):
        climate.rain||climate.dynamic?new Drizzle(scene,climate,false,track):null
    }
    if(!this.halos||this.stageCar!==this.car){
      this.halos?.dispose()
      this.stageCar=this.car
      this.world.fitLighting(this.car,this.ext.root)
      this.halos=new LensBloom(this.scene,this.car)
    }
    await rest()
    this.cockpit.scene.environment=this.scene.environment
    this.cockpit.scene.environmentIntensity=.24
    if(this.ext.stageSteps)await inSteps(this.ext.stageSteps())
    at(.86)
    this.ext.loose?.clear()
    this.spray.clear()
    this.scene.add(this.ext.root)
    if(this.ghost){
      this.ghost.root.visible=false
      this.scene.add(this.ghost.root)
    }
    await this.warm(at)
    at(1)
  }
  // Send whatever is new in the stage and the cabin to the graphics chip.
  async warm(at=()=>{}){
    const {direct,cabin,samples}=this.aa,high=!!this.optics&&this.quality==='high'
    const mist=this.climate.inversion||this.climate.dynamic
    const on=this.track.sample(5)
    this.cam.position.set(on.x,on.y+2.4,on.z)
    this.cam.updateMatrixWorld()
    // Ground and road read the wide shadow map. Without one they do not draw.
    this.world.updateSun?.(this.r,this.cam.position,this.quality)
    await warmUp(this.r,[{scene:this.scene,camera:this.cam}],high||mist||direct!==null,high?samples:direct??0)
    at(.95)
    await warmUp(this.r,[{scene:this.cockpit.scene,camera:this.cockpit.camera}],high||direct!==null,high?cabin:direct??0)
  }
  draw(vehicle,requested,dt,shake=1,shot=null,realTime=dt,pace=null){
    const falling=!!vehicle.excursion
    if(falling&&(!shot||shot.broadcast)){requested=2;shot=null}
    const shoulder=requested===shoulderView,mode=insideMode(requested)
    const cut=shoulder!==this.lastShoulder||this.wasFalling!==falling
    this.wasFalling=falling
    const {track,s,yaw}=vehicle,c=this.cam,r=this.r
    this.ext.fitTyres?.(treadLook(track,vehicle.tyreSet))
    const car=this.ext.root,p=placeCar(car,vehicle),root=car.position
    if(pace&&!this.ghost&&this.ext.silhouette){
      this.ghost=new Ghost(this.ext,this.car.dynamics)
      this.scene.add(this.ghost.root)
    }
    this.ghost?.update(vehicle,falling||vehicle.field?null:pace)
    const heading=p.heading+yaw
    const slope=car.rotation.x,roll=car.rotation.z
    const view=vehicle.view, lamps=vehicle.lights??true
    const vel=clamp(vehicle.speed/130,0,1)
    const glance=clamp(vehicle.rate*.063+.108*Math.atan2(vehicle.v,Math.max(3,Math.abs(vehicle.u))),-.106,.106)*shake
    // The external cameras keep their existing body vibration. Onboard,
    // both render passes follow the same contact-driven head movement.
    if(!mode)view.recoil=onboardMotion(vehicle)
    const rumble=mode?vehicle.impact*Math.sin(vehicle.elapsed*76)*.067+
      (vehicle.scrape||0)*Math.sin(vehicle.elapsed*123)*.006:0
    const jounce=mode?vehicle.shake*.061+vehicle.bump*Math.sin(vehicle.elapsed*78)*.012:0
    const lift=vehicle.spec.rideLift||0
    const vibration=(rumble+(vehicle.heave-lift)*1.16+jounce)*shake
    car.visible=mode!==0

    this.roadAhead.set(root.x+Math.sin(heading)*13,root.y,root.z-Math.cos(heading)*13)
    const refresh=this.aimSun(this.roadAhead,!this.frame)
    const resetChase=this.chaseHeading==null||!this.holdChase&&(this.lastMode!==2||this.lastShot||cut)
    this.holdChase=false
    if(resetChase)this.chaseHeading=heading
    if(mode===2&&shot)shot.place(c,car,vehicle,this.world,shake)
    else if(falling)followFall(c,vehicle,this.world)
    else if(mode===2){
      // The trailing camera follows a blend of the body and the direction
      // of travel. A slide reveals the outside flank, without a sudden spin.
      const slip=Math.atan2(vehicle.v,Math.max(3,Math.abs(vehicle.u)))
      const follow=heading+.59*slip
      this.chaseHeading+=Math.atan2(Math.sin(follow-this.chaseHeading),Math.cos(follow-this.chaseHeading))*(1-Math.exp(-4.86*dt))
      const theta=this.chaseHeading,d=this.car.chase.distance+vel*.3+(track.circuit?1.12:0)
      const height=this.car.chase.height+(track.circuit?.95:0)
      const back=track.sample(s-d)
      const x=p.x-Math.sin(theta)*d,z=p.z+Math.cos(theta)*d
      const left=Math.cos(back.heading),across=Math.sin(back.heading)
      const lateral=(x-back.x)*left+(z-back.z)*across,limit=track.width*.5+.26
      const correction=vehicle.field?0:clamp(lateral,-limit,limit)-lateral
      const camber=(lateral+correction)*back.bank
      c.position.set(x+left*correction,back.y+camber+height+vel*.18+vibration*.58,z+across*correction)
      if(vehicle.field){
        c.position.y=p.y+height+vel*.18+vibration*.58
        liftEye(c.position,new V(p.x,p.y+.83,p.z),this.world,.65)
      }
      this.chaseClearance??=new ChaseClearance()
      const close=this.chaseClearance.place(this.world,vehicle,root,c.position,dt,resetChase)
      const lead=clamp(Math.atan2(Math.sin(heading-theta),Math.cos(heading-theta)),-.42,.42)*.54
      const target=theta+lead
      const leadY=vehicle.field?clamp(vehicle.field.grade*2.35,-.73,.45):p.slope*3.4
      const ahead=3.4-3.08*close
      c.lookAt(p.x+Math.sin(target)*ahead,p.y+1.13+leadY+vel*.11,p.z-Math.cos(target)*ahead)
      c.rotateZ((roll*.23-view.roll*.24+rumble*.074)*shake)
      c.fov=(track.circuit?49:45)+vel*6+19*close
    }else{
      const hood=mode===1
      const {origin,rail:mount}=perch(vehicle.spec.loads?.key)
      const local=hood?new V(...this.car.hood.eye):new V(...origin)
      if(!hood){
        if(shoulder)local.set(local.x+mount.x,local.y+mount.y,local.z+mount.z)
        else local.x+=driverEye.x
      }
      c.position.copy(local.applyQuaternion(car.quaternion).add(root))
      c.position.y+=vibration+lift
      const look=hood?this.car.hood.tilt:shoulder?mount.pitch:driverEye.pitch
      c.rotation.set(slope-look+view.pitch*(hood||shoulder?.88:.51)*shake+vibration*.28,
        -heading-(hood?0:shoulder?mount.yaw:glance)+jounce*.087*vehicle.bumpSide*shake,
        roll-view.roll*(hood||shoulder?.91:.64)*shake,'YXZ')
      if(!hood)moveEye(c,view.recoil,shake,shoulder)
      c.fov=shoulder?mount.fov:(hood?62:58)+vel*3
    }
    // Narrow desktop panes still need enough horizontal field to see both
    // edges of the car. Avoid a change to the physics or cockpit near plane.
    if(!shot&&c.aspect<1.05) c.fov+=Math.min(26,38*(1.05-c.aspect))
    c.updateProjectionMatrix()
    const film=shot?.film
    if(film)shot.expose(c,car,vehicle,view,r.domElement)
    else if(shot)frameSubject(c,shot)
    const daylight=this.illumination.sample(s,view.rainClock,vehicle.climate)
    const shade=this.bodyShade??=new V()
    this.world.lightAt(root,shade,r.shadowMap.enabled)
    const glow=this.roofLamps??=new V()
    this.world.lampsAt?.(root,s,vehicle.offset,glow)
    view.rearCabin=!!shot?.rearCabin
    view.pipe=this.car.electric?null:(this.tailpipe??=new Tailpipe()).step(vehicle,this.car.sound)
    this.pack?.update(this,dt)
    const sceneryMoved=this.world.update(s,dt,c,this.quality,car,view,mode,lamps,vehicle,this.pack)
    this.world.updateSun?.(r,this.roadAhead,this.quality,view)
    let reflection=null
    if((car.visible||shoulder&&this.quality!=='low')&&this.probe)
      reflection=this.probe.capture(r,this.scene,this.world,root,this.quality,!this.frame||cut||mode!==this.lastMode)
    const rearPass=mode?0:this.mirrors.pass(this.frame,this.quality,cut||this.lastMode!==mode)
    if((car.visible||rearPass)&&this.probe){
      const soil=.21+.86*view.film.rear
      this.ext.setFinish?.(reflection,daylight.wetness,soil,lamps,roofAt(track,s),shade,glow)
    }
    this.ext.update(view,!!rearPass)
    if(this.ext.loose){
      if(this.ext.loose.parent!==this.scene)this.scene.add(this.ext.loose)
      this.ext.loose.update(vehicle,this.world.ground,film?shot.ray.time:0)
      if(view.kegs?.loose.some(b=>b.rest<18&&c.position.distanceToSquared(b.x)<1600))this.ext.loose.changed=true
    }
    if(this.world.lamps)shadeLoose(this.world.lamps,vehicle,this.pack?.race?.entries,c.position,
      film?shot.ray.time:0,this.ext.loose?.panels)
    this.crash?.update(vehicle,car,film?shot.ray.time:0,this.pack,this.ext.loose)
    const post=!!this.optics&&this.quality==='high'
    this.drizzle?.update(c,dt,this.quality,r,car,vehicle,lamps,film?shot.ray:null,shot?.broadcast,this.world.lamps,
      post?this.spray?.flecks.layer:null)
    this.halos?.update(car,c,daylight.wetness,view,mode,lamps)
    this.spray?.update(car,vehicle,mode,dt,r.domElement,c,this.sunVector,post,this.quality,this.pack)
    if(this.spray){
      const pipes=this.pack?.pipes()??[]
      if(car.visible&&!this.car.electric)pipes.unshift({root:car,outlet:this.ext.outlet,pipe:this.tailpipe,vehicle})
      this.spray.fumes.update(pipes,c,dt,r.domElement.width,r.domElement.height,post?this.spray.flecks.layer:null,this.quality)
      const mist=this.spray.flecks
      mist.uniforms.shutter.value=film ? .0025 : .0128
      if(film)mist.uniforms.seconds.value+=shot.ray.time
    }
    const waterTier=this.preset==='auto'&&!film?this.budget.step:0
    if(!falling&&Math.abs(vehicle.offset)<track.width*.5+4){
      const reflected=this.pack?.reflection(car,mode===2&&this.quality!=='low')??car
      this.world.reflect(r,c,s,this.quality,reflected,waterTier,mode===2)
    }
    // The cockpit hides the shell but shed parts can still fly across
    // the road. Cache scenery again as soon as the last piece settles.
    r.shadowMap.autoUpdate=refresh||mode!==0||this.lastMode!==mode||!!this.pack||!!this.ext.loose?.changed||!!sceneryMoved
    const band=!mode&&this.cropCabin!==false?windscreenBand(shoulder,this.aspect,glance,vehicle.spec.loads?.key==='logan'):null
    if(post){
      if(cut||mode!==this.lastMode)this.budget.restart()
      const level=this.preset==='auto'&&(!shot||shot.broadcast)?this.budget.observe(realTime):0
      this.optics.draw(r,this.scene,c,this.sun,daylight,{
        vehicle,mode,focus:shot?.focus||0,aperture:shot?.aperture,car:mode?car:null,dt,blur:this.blur,band,level,
        rivals:this.pack?.rivals,lamps:this.world.lamps,
        reset:!!film||!this.frame||cut||shot!==this.lastShot,film
      })
      this.spray.draw(r,c,this.optics.resolved.texture,this.climate.winter?this.drizzle:null)
      if(film)film.add(r,c)
    }else if(daylight.inversion||daylight.dynamic){
      this.fogLens??=new FogLens(r,this.optics?.mist)
      this.fogLens.draw(r,this.scene,c,this.sun,daylight,this.world.lamps,this.quality==='low'?2:1,band,null,
        this.aa.mode==='auto'?0:this.aa.samples)
    }else this.direct.draw(r,this.scene,c)
    r.shadowMap.autoUpdate=true
    if(!mode){
      // Draw the two small views after the road has updated the sun's
      // shadow map. This also covers a single paused frame after seeking.
      if(rearPass){
        const air=daylight.inversion||daylight.dynamic?{sun:this.sun,climate:daylight,lamps:this.world.lamps,
          field:(post?this.optics:this.fogLens).mist.uniforms.banks.value}:null
        this.mirrors.capture(r,this.scene,this.world,this.ext,rearPass,this.mirrorFar,air)
      }
      if(this.cockpit.lightCabin){
        const forest=track.id==='santa',climate=daylight
        const light=this.sunVector.clone().applyQuaternion(car.quaternion.clone().invert())
        const roof=roofAt(track,s)
        this.cockpit.lightCabin(light,climate.sun*.89*(1-.88*roof)*(1-shade.y),this.sun.color,
          climate.bounce*(forest?.87:1.04)*(1-.69*roof)*(1-.68*shade.x),
          {car,climate,reflection,shadow:r.shadowMap.enabled?this.sun.shadow:null})
        this.cockpit.scene.environmentRotation.y=heading
      }
      this.cockpit.update({...view,track,s,shoulder,occupied:shoulder||this.hands!==false,
        aspect:this.aspect,shake,lateral:vehicle.ay,forward:vehicle.ax,shakeSpeed:vehicle.shake,look:glance,
        background:post?this.optics.resolved:null})
      if(this.optics&&this.quality==='high')this.optics.drawInterior(r,this.cockpit.scene,this.cockpit.camera)
      else this.direct.draw(r,this.cockpit.scene,this.cockpit.camera,true)
    }
    this.lastShoulder=shoulder;this.lastMode=mode;this.lastShot=shot;this.frame++
  }
}
