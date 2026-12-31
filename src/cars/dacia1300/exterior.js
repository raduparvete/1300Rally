import {whole} from '../../steps.js'
import {pressing} from '../m461/mesh.js'
import {muscel} from '../m461/body.js'
import {raidBed} from '../raid/load.js'
import {inset} from '../../hubs.js'
import {parts} from '../../battle/breakage.js'
import {armour,luggageKit} from '../battle/kit.js'
import {raceGlass} from '../battle/glass.js'
import {battleRim,sizeRim} from '../battle/wheels.js'
import {detachable} from '../battle/loose.js'
import {sunSteps} from '../shadowMesh.js'
import {coatShader} from '../roadCoat.js'
import {gravelWheel} from '../raid/wheels.js'
import {lowTyre,splitRim,pairedSpokes,magnesium} from '../wild/wheels.js'
import {coverStays} from '../wild/coasta/aero.js'
import {stance} from '../wild/stance.js'
import {studSteel,treadGeometry} from '../treads.js'
import {shellFor} from '../coachworks/profiles.js'
import {sheet as bodyPanels,glazing} from '../coachworks/sheet.js'
import {rims} from '../coachworks/hardware.js'
import {passengerCell} from '../coachworks/cell.js'
import {passengerRoom} from '../logan/interior.js'
import {fittingsFor} from '../coachworks/trim.js'
import {loganSteps} from '../logan/body.js'
import {loganWheel} from '../logan/wheel.js'
import {luggageCarrier} from './breakRack.js'
import {deliveryLoad} from './breakKegs.js'
import {roofKit} from '../militie/roof.js'
import {fitCargo} from './breakCargo.js'
import {fittings} from './attachments.js'
import {fracturedPane} from './windscreenDamage.js'
import {crumple,fractureDamage} from './deformation.js'
import {mountMirrors} from './mirrorMount.js'
import {rearTrim} from './rearTrim.js'
import {fitEngine} from './engineBay.js'
import {fitExhaust} from '../exhaust.js'
import {prepareDoors} from '../doors/index.js'
import {articulate} from './axles.js'
import {runningFloor} from './underbody.js'
import {competitionWheel} from './r100.js'
import {originalWheel} from './steelWheel.js'
import {coveredWheel} from '../cn4/wheel.js'
import {deepWheel} from '../wild/lup/wheel.js'
import {breakHinge} from './breakProfile.js'
import {panelWarp} from './panelWarp.js'
import * as THREE from 'three'
import { batch, pi, tau, clamp, seq, mix } from './extSurface.js'
import { paint } from './extPaint.js'
import {finishKit} from './finishes.js'
import { buildBody, axle, windscreen } from './extBody.js'
import {wiperAssembly,linkageFor} from './linkage.js'
import {fitCrew} from './crew.js'
import {outsideCabin} from '../cabins/outside.js'
import { buildTrim } from './extTrim.js'

const track=1.312
export const tireRadius=.29

// The Logan rolls on tyres of its own shape. Its Battle version does not.
const ownTyre=m=>m.family==='logan'&&!m.battle
function wheel(m,entry) {
  const b=batch(m.raid?'15-inch gravel wheel':m.family==='logan'?'15-inch wheel':m.works?'13-inch competition wheel':m.classic?'13-inch saloon wheel':'13-inch rally wheel')
  if(entry?.family==='m461'&&!entry.battle){
    // The imported tyre includes the tread. Keep a continuous casing
    // under it when the stage setup substitutes a winter or gravel mould.
    lathe(m.tire,[[-.056,.165],[-.077,.186],[-.079,.221],[-.069,.255],
      [-.055,.281],[.055,.281],[.069,.255],[.079,.221],[.077,.186],[.056,.165]],64)
    b.add(m.tread,pressing('rubber'))
    b.add(m.rim,pressing('rim'))
    const wheel=b.finish()
    wheel.name='16-inch military steel wheel'
    return wheel
  }
  // Sections are measured from the wheel centre in (outward, radius).
  function lathe(mat,section,segments=40) {
    const points=section.map(([x,r])=>new THREE.Vector2(r,x))
    const lathe=new THREE.LatheGeometry(points,segments).rotateZ(-pi/2)
    if(mat===m.tire || mat===m.rim){
      const span=mat===m.tire ? .6 : .36
      const {position,uv}=lathe.attributes
      for(let i=0;i<position.count;i++) {
        uv.setXY(i,.5-position.getZ(i)/span,.5+position.getY(i)/span)
      }
    }
    b.add(mat,lathe)
  }
  if(ownTyre(m)){
    const {tyre,radius}=shellFor(entry)
    loganWheel(b,m,entry,tyre/.155,radius/tireRadius)
  }else{
  if(m.maxi||m.varf)lowTyre(m,lathe)
  else{
  lathe(m.tire,[[-.067,.157],[-.077,.183],[-.082,.222],[-.076,.259],
    [-.064,.277],[-.055,.282],[.055,.282],[.064,.277],[.076,.259],[.081,.225],
    [.08,.213],[.077,.179],[.065,.159]],64)
  lathe(m.tread,[[.076,.179],[.081,.184],[.082,.193],[.08,.196]],48)
  lathe(m.tread,[[.076,.258],[.08,.249],[.08,.244],[.078,.239]],48)
  }
  for(const x of [-.052,-.017,.017,.052]) {
    const shoulder=Math.abs(x)>.04
    const radius=shoulder ? .2825 : .285
    for(let i=0;i<48;i++) {
      const t=(i+Math.abs(x)*12)*tau/48
      b.box(m.tread,[x,radius*Math.cos(t),radius*Math.sin(t)],
        [.031,.010,shoulder ? .027 : .03],0,[t,x*5.2,0,'XYZ'])
      if (shoulder) b.box(m.tread,[x*1.282,.267*Math.cos(t),.267*Math.sin(t)],
        [.014,.023,.019],0,[t,0,x*7.7,'XYZ'])
    }
  }
  if(!m.raid&&!m.battle&&!m.maxi&&!m.varf&&!m.coasta)b.cyl(m.steel,[0,0,0],.166,.097,'x',40)
  if(m.battle){
    battleRim(b,m,entry,false)
    b.form(g=>sizeRim(entry,g))
  }
  else if(m.raid)gravelWheel(b,m,lathe)
  else if(m.maxi)splitRim(b,m,lathe)
  else if(m.varf)pairedSpokes(b,m,lathe)
  else if(m.coasta)magnesium(b,m,lathe)
  else if(m.lup)deepWheel(b,m,lathe)
  else if(m.family)rims(b,m,lathe)
  else if(m.works)competitionWheel(b,m,lathe)
  else if(m.cn4)coveredWheel(b,m,lathe)
  else if(m.classic)originalWheel(b,m,lathe)
  else{
    lathe(m.rim,[[-.063,.175],[.058,.175],[.075,.173],[.076,.165],[.071,.152],
      [.054,.138],[.053,.122],[.056,.097],[.072,.081],[.076,.049],[.073,.002]],48)
    lathe(m.chrome,[[.063,.178],[.074,.177],[.079,.17],[.078,.164],[.071,.161]],48)
    b.cyl(m.steel,[.076,0,0],.087,.002,'x',36)
    lathe(m.rim,[[.076,.087],[.079,.083],[.08,.079],[.079,.043]],36)
    b.cyl(m.steel,[.081,0,0],.045,.014,'x',24)
    b.cyl(m.chrome,[.09,0,0],.039,.02,'x',24,.045)
    for(let i=0;i<12;i++){
      const t=tau*i/12
      b.blob(m.grille,[.055,.121*Math.cos(t),.121*Math.sin(t)],[.003,.012,.023],[t,0,0],10)
      if(i%4===0){
        const y=.063*Math.cos(t),z=.063*Math.sin(t)
        b.cyl(m.steel,[.082,y,z],.017,.012,'x',12)
        b.cyl(m.chrome,[.09,y,z],.012,.018,'x',6)
        b.cyl(m.grille,[.1,y,z],.005,.002,'x',6)
      }
    }
  }
  }
  const wheel=b.finish()
  for (const mesh of wheel.children) {
    // Both sides are visible on the Raid's upright spares and after a
    // wheel comes off. Reverse only complete inner sidewall triangles in
    // the unindexed batch so the band under the tread stays continuous.
    if(mesh.material===m.tire){
      const {position,uv}=mesh.geometry.attributes
      for(let i=0;i<position.count;i+=3){
        if(Math.max(position.getX(i),position.getX(i+1),position.getX(i+2))>0)continue
        for(let k=i;k<i+3;k++)uv.setX(k,1-uv.getX(k))
      }
    }
    // The occlusion from the fender and the ground stays in place even
    // when the wheel rotates. Evaluate the distance from the axle in world space.
    mesh.material=mesh.material.clone()
    mesh.material.onBeforeCompile=shader=>{
      shader.vertexShader='varying float hubY;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        hubY = (mat3(modelMatrix) * position).y;
        #include <begin_vertex>
      `)
      shader.fragmentShader='varying float hubY;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight *= (0.34 + 0.66 * smoothstep(-0.299,-0.188,hubY))
                       * (1.0 - 0.72 * smoothstep(0.11, 0.31,hubY));
        outgoingLight += reflectedLight.indirectSpecular * 0.28;
        #include <opaque_fragment>
      `)
    }
  }
  return wheel
}

export const createExterior=whole(exteriorSteps)
export function* exteriorSteps(entry) {
  const root=new THREE.Group()
  const shape=shellFor(entry)
  const model=entry?.model||(entry?.estate?'Dacia 1300 Break':'Dacia 1300')
  root.name=model+' • '+(entry?.number||'17')
  const m=paint(entry), bodyBatch=batch((entry?.model||'Dacia 1300')+' coachwork',shape?.064:0)
  // The Lup has the Break's body, but wheels and a height of its own.
  const low=m.lup?stance.lup:null,drop=stance[entry?.wild]?.drop
  const radius=(low||shape)?.radius||tireRadius,span=(low||shape)?.track||track,halfBase=shape?.axle||axle
  const setFinish=finishKit(m,entry,halfBase)
  if(m.battle)raceGlass(m.windows,entry)
  const skin=batch('Bonnet skin'),trunk=batch(shape?.pickup?'Papuc tailgate':shape?.eleven?'Engine cover':m.estate?'Break tailgate':'Boot lid')
  const front=batch('Front bumper assembly',shape?.072:0),rear=batch('Rear bumper assembly',shape?.072:0)
  const plane=shape?.wild&&!shape.eleven?batch('Rear wing'):null
  const doors=prepareDoors(bodyBatch,m,shape)
  const profile=shape||buildBody(bodyBatch,m,skin,trunk)
  yield
  const carrier=m.rack?luggageCarrier(bodyBatch,m,profile,root,entry):null
  if(shape?.ims)muscel(bodyBatch,m,shape,skin,front,rear,trunk,entry)
  else if(shape?.logan){
    yield* loganSteps({body:bodyBatch,skin,trunk,front,rear},m,shape,entry)
    passengerRoom(bodyBatch,m,entry)
    yield
  }else if(shape){
    bodyPanels(bodyBatch,m,shape,skin,trunk)
    yield
    glazing(bodyBatch,m,shape)
    yield
    fittingsFor(bodyBatch,m,shape,skin,front,rear,trunk,entry,plane)
    yield
    passengerCell(bodyBatch,m,shape)
  }else buildTrim(bodyBatch,m,skin,front,rear,trunk)
  yield
  const shell=bodyBatch.finish(),lid=skin.finish(),fore=front.finish(),aft=rear.finish()
  yield
  const warp=panelWarp(shape,m.estate)
  const boot=trunk.finish(),foil=plane?.finish()
  yield
  const sheet=[shell,lid,fore,aft,boot,...(foil?[foil]:[])]
  const reveals=doors.finish()
  yield
  for(const surface of [...sheet,...reveals])surface.traverse(warp)
  yield
  const metalwork=sheet.flatMap(g=>g.children)
  const rim=wheel(m,entry),wheels=[]
  yield
  // The Logan is furnished with its body. The others share one builder.
  const room=shape?.logan?[]:outsideCabin(entry,shape)
  if(room.length)shell.add(...room)
  yield
  const cargoFrame=m.raid?raidBed(m,entry,rim):null
  if(cargoFrame)shell.add(cargoFrame)
  const beacons=entry?.beacons?roofKit(m,entry):null
  yield
  const floor=runningFloor(entry)
  // Hidden door jambs deform with the shell but never enter the timing ghost.
  const dents=crumple([...metalwork,...reveals.flatMap(g=>g.children),...room,...(cargoFrame?.children||[]),...(beacons?.steel||[]),floor],m)
  yield
  const mirrors=mountMirrors(shell,m,profile)
  yield
  doors.mount(shell,mirrors)
  mirrors.update()
  const latch=new THREE.Group()
  latch.name=m.estate?'Tailgate hinges':'Boot hinges'
  if(shape?.lidHinge)latch.position.set(0,...shape.lidHinge)
  else if(shape)latch.position.set(0,shape.boot[2],shape.boot[1])
  else if(m.estate)latch.position.set(...breakHinge)
  else latch.position.set(0,.912,1.493)
  boot.position.copy(latch.position).negate()
  latch.add(boot)
  // The Maxi's lid carries the wing, on bolts that let go first. The pickup's
  // stands on the floor of its bed.
  if(foil)(shape.pickup?shell:boot).add(foil)
  shell.add(fore,aft,latch)
  const stays=shape?.lidProp?coverStays(shell,m,shape):null
  const pivot=new THREE.Group()
  pivot.name='Front bonnet hinges'
  const swing=shape?.bonnetHinge
  if(swing)pivot.position.set(0,swing[1],swing[0])
  else if(shape)pivot.position.set(0,shape.bonnet[3],shape.bonnet[2])
  else pivot.position.set(0,.776,-1.964)
  lid.position.copy(pivot.position).negate()
  pivot.add(lid);shell.add(pivot)
  const kit=entry?.battle?armour(entry,shape,m,shell,fore,aft,lid,boot):{...luggageKit(entry,shape,m,shell),foil}
  yield
  const exhaust=fitExhaust(shell,entry,{floor})
  yield
  const kegs=entry?.kegs?deliveryLoad(shell,carrier.gear,m,entry):null
  if(kegs)carrier.update(shell)
  // Measure the assembled body, with its own mirrors and bumper overhang.
  // Leave room for suspension travel, body roll and depth reconstruction.
  const measure=()=>new THREE.Box3().setFromObject(shell)
  const roof=beacons?measure().max.y:0
  if(beacons)shell.add(beacons.group)
  const {min,max}=measure()
  root.userData.shutterBounds=new THREE.Vector4(Math.max(-min.x,max.x)+.071,
    max.y+.14,min.z-.084,max.z+.084)
  if(beacons)root.userData.shutterBounds.roof=roof
  const rig=shape?new THREE.Group():shell
  if(shape){
    rig.name='Seating position'
    rig.position.set(shape.logan?0:shape.driver[0],shape.driver[1],shape.driver[2])
    if(shape.eleven)rig.scale.x=.935
    shell.add(rig)
  }
  const placeCrew=fitCrew(rig,m.raid||!!shape?.wild,shape,!!entry?.cup,!!entry?.militie,!!entry?.cn4),pane=shape?.windscreen||windscreen
  yield
  const glass=fractureDamage(shell,fracturedPane(shell,(u,t)=>pane(-1,u,t,.0035)),m)
  yield
  const link=linkageFor(entry?.family),sweepScreen=wiperAssembly(shell,link.onBody({windscreen:pane}),link,!!(shape?.pickup||shape?.logan||m.cn4))
  const suspension=new THREE.Group()
  suspension.name='Sprung chassis'
  suspension.position.y=.442
  shell.position.y=-.442
  suspension.add(shell)
  root.add(suspension)

  for(const s of [-1,1]) for(const end of [-1,1]) {
    const hub=new THREE.Group(), rolling=rim.clone()
    if(shape)rolling.scale.set((end>0&&shape.rearTyre||shape.tyre)/.155,radius/tireRadius,radius/tireRadius)
    else if(m.works)rolling.scale.x=1.09
    else if(low)rolling.scale.set(low.tyre/.155,radius/tireRadius,radius/tireRadius)
    if(entry?.battle)rolling.scale.x=entry.tyreWidth/.155
    hub.name=(end===-1?'Front':'Rear')+(s<0?' left':' right')
    hub.position.set(span*.5*s,radius,halfBase*end)
    hub.add(rolling)
    root.add(hub)
    // The footprint stays down as the tread rotates. Bulge at the bead,
    // compress at the bottom, leave the rim and hub circular.
    const soft={value:new THREE.Vector3()}
    const source={value:new THREE.Vector4(0,0,0,0).setComponent(wheels.length,1)}
    for(const mesh of rolling.children){
      const rubber=['Tire compound','Tread edge'].includes(mesh.material.name)
      const base=mesh.material
      const mat=mesh.material=base.clone()
      mat.userData.roadCoat=true
      mat.customProgramCacheKey=()=>base.customProgramCacheKey()+(rubber?'-low-pressure':'-rim')
      mat.onBeforeCompile=(shader,renderer)=>{
        base.onBeforeCompile(shader,renderer)
        shader.uniforms.tyreSource=source
        shader.vertexShader='varying vec3 wheelLocal;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','wheelLocal=position;\n#include <begin_vertex>')
        shader.fragmentShader='varying vec3 wheelLocal;uniform vec4 tyreSource;\n'+shader.fragmentShader
        coatShader(shader,setFinish.coat,'wheelDirt(wheelLocal,tyreSource)')
        if(!rubber)return
        shader.uniforms.contactPatch=soft
        shader.vertexShader='uniform vec3 contactPatch;\n'+shader.vertexShader
          .replace('#include <begin_vertex>',`
            #include <begin_vertex>
            float down=-dot(position.yz,contactPatch.xy);
            float crush=max(0.,down-(.289-.047*contactPatch.z));
            transformed.yz+=contactPatch.xy*crush;
            transformed.x+=.016*contactPatch.z*sign(position.x)*smoothstep(.162,.233,down);
          `)
      }
    }
    wheels.push({hub,rolling,end,s,soft})
  }

  // The car leaves the works on the tyres modelled with its wheels. The
  // other sets only change the tread, so rims, dirt and flats carry over.
  const treads=new Map()
  let tread='works'
  function fitTyres(look='works'){
    if(look===tread)return
    tread=look
    for(const {rolling} of wheels){
      const rubber=rolling.children.find(o=>o.material.name==='Tread edge')
      if(!treads.has('works'))treads.set('works',{rubber:rubber.geometry,studs:null})
      if(!treads.has(look))treads.set(look,treadGeometry(look,(m.family!=='m461'||m.battle)&&!ownTyre(m)&&!m.maxi&&!m.varf))
      const {rubber:mould,studs}=treads.get(look)
      rubber.geometry=mould
      let pins=rolling.children.find(o=>o.name==='Tyre studs')
      if(studs&&!pins){
        pins=new THREE.Mesh(studs,studSteel)
        pins.name='Tyre studs'
        rolling.add(pins)
      }else if(!studs&&pins)rolling.remove(pins)
    }
  }

  shell.add(floor)
  const moveAxles=articulate(root,shell,wheels,entry)
  const damage=detachable(root,{fore,aft,lid,boot,kit,wheelNodes:wheels.map(w=>w.rolling)},update)
  let engine,cargo,trim
  // Build once per car as the stage loads. No baking of grain, waybills
  // or piping on the first frame when the driver looks behind.
  function prepareRear(){
    if(shape)return
    trim??=rearTrim(shell,m)
    if(m.estate) cargo??=fitCargo(shell,boot,m,entry,rim)
    trim(false)
    cargo?.(0,false)
  }
  function installEngine(){
    engine??=fitEngine(shell,shape?.eleven?boot:lid,entry,warp,boot)
  }
  let sunPrepared=false
  function* stageSteps(){
    prepareRear()
    yield
    // Keep title/garage selection light, but never bake the engine's
    // ambient occlusion on the first frame of an accident.
    installEngine()
    yield
    engine({},0)
    yield
    if(!sunPrepared){
      yield* sunSteps(root)
      sunPrepared=true
    }
  }
  function update(view={},reflected=false) {
    const {steer=0,spin=0,brake=0,roll=0,pitch=0,heave=drop?-drop:0,wheelDrop,wheelSpin,wheelSteer,sweep=0}=view
    doors.beforeDents(view.condition)
    dents(view.condition)
    mirrors.update(view.condition)
    doors.update(view.condition,view.doors)
    carrier?.update(shell,view.carrier)
    beacons?.update(view)
    kegs?.(view.kegs,damage.loose)
    glass(view.condition)
    const c=view.condition
    fittings(fore,aft,c)
    damage.update(view,reflected)
    const showBay=m.estate&&(view.inspection||view.rearCabin||!!(c?.missing&parts.boot))
    if(view.rearCabin&&!shape&&!trim)trim=rearTrim(shell,m)
    trim?.(!!view.rearCabin,c)
    const gate=view.inspection?clamp(view.gate||0):0
    latch.rotation.x=shape?.pickup?Math.max(1.569*gate,c?.trunk||0):
      m.estate&&view.inspection?-1.605*gate:-(c?.trunk||0)
    if(m.estate&&!cargo&&(showBay||c?.trunk>.008))cargo=fitCargo(shell,boot,m,entry,rim)
    cargo?.(latch.rotation.x,showBay,!!(c?.missing&parts.boot),c)
    const middle=shape?.engineAt==='middle',behind=shape?.eleven||middle
    const open=clamp(Math.max(view.open||0,((behind?c?.trunk:c?.lid)||0)/1.238))
    pivot.rotation.x=behind?-(c?.lid||0):(swing?1.02:-1.238)*open
    if(behind)latch.rotation.x=-Math.max((shape.lidTurn||1.605)*(view.open||0),c?.trunk||0,shape.lidProp||0)
    stays?.(-latch.rotation.x,!(c?.missing&parts.boot))
    const exposed=c?.missing&(behind?parts.boot:parts.bonnet)
    // With the engine in the middle, both lids have something under them.
    const nose=middle?c?.missing&parts.bonnet?1:c?.lid||0:0
    if((open||nose||view.underside||exposed||shape?.lidProp)&&!engine)installEngine()
    engine?.(view,exposed?1:open,nose)
    exhaust(view)
    if(root.visible||reflected){
      sweepScreen(sweep)
      placeCrew(view)
      setFinish.contact(view)
    }
    suspension.rotation.set(pitch,0,-roll)
    suspension.position.y=.442+heave
    for(let i=0;i<wheels.length;i++) {
      const {hub,rolling,end,s}=wheels[i]
      const damage=c?.corners?.[i]
      const tyre=view.tyres?.[i]
      const camber=tyre?.camber||tyre?.bent||damage?.bend||0
      const phase=wheelSpin?.[i]??spin
      // A folded wishbone pulls the hub inward. Suspension arms and
      // half-shafts use this same hub transform in articulate().
      const inward=inset(damage)
      hub.position.set(s*(span*.5-inward),radius+(wheelDrop?.[i]||0),
        halfBase*end+(damage?.setback||0))
      hub.rotation.y=(s<0?pi:0)-(wheelSteer?.[i]??(end===-1?steer:0))
      hub.rotation.z=s*camber+.046*(damage?.rim||0)*Math.sin(phase)
      rolling.rotation.x=-s*phase
      wheels[i].soft.value.set(Math.cos(rolling.rotation.x),-Math.sin(rolling.rotation.x),view.tyres?.[i].flat||0)
    }
    if(root.visible)moveAxles()
    const running=m.tail.userData.lit??.08
    m.brake.emissiveIntensity=.045+.55*running+clamp(brake*2.7)*5.24
    m.tail.emissiveIntensity=.04+running+clamp(brake*2.7)*3.11
    m.reverse.emissiveIntensity=view.gear<0?2.79:.047
    m.rearPlate.emissiveIntensity=.014+.23*running
  }
  update()
  // Only painted and glazed surfaces with the fixed trim enter the
  // translucent timing car. Omit cabin geometry and moving wipers.
  function silhouette(){
    const tones=new Map([
      [m.canvas,.51],[m.ivory,.86],[m.hatch,.78],[m.deck,.94],[m.ends,.78],[m.back,.78],...m.side.map(k=>[k,.88]),
      [m.arch,.48],[m.trim,.65],[m.chrome,.91],[m.bumper,.98],[m.rubber,.08],
      [m.grille,.07],[m.windows,.21],[m.plate,.8],[m.rearPlate,.83],
      [m.head,1],[m.beam,1],[m.spot,1],[m.position,.75],[m.fog,.75],[m.garnet,.07],[m.brake,-1],[m.tail,-1],
      [m.indicator,.54],[m.reverse,.75],[m.slats,.12],[m.steel,.28],[m.clear,.75],[m.badge,.39],[m.reflex,.34],
      [m.band,.31],[m.mould,.08],[m.handle,.08],[m.repeater,.75],[m.bowl,.94],[m.divide,.7],[m.bezel,.09],[m.shield,.45],[m.skirt,.84]
    ])
    // The engine cover of the Coastă always stands open, on its ghost as well.
    const propped=g=>{
      const [,y,z]=latch.position.toArray()
      return g.clone().translate(0,-y,-z).rotateX(-shape.lidProp).translate(0,y,z)
    }
    const panels=metalwork.filter(o=>tones.has(o.material))
      .map(o=>({geometry:shape?.lidProp&&boot.children.includes(o)?propped(o.geometry):o.geometry,tone:tones.get(o.material)}))
    return {panels,ride:.442}
  }
  return {root,update,setFinish,silhouette,mirrors,outlet:exhaust.outlet,prepareRear,stageSteps,prepareStage:whole(stageSteps),loose:damage.loose,fitTyres,treads,
    get frontBay(){return shape?.eleven?kit.well:engine?.fixed}}
}
