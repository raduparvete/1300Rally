import {radioSet} from '../militie/radio.js'
import {lateMaterials,lateStation} from '../cn4/cabin.js'
import {whole} from '../../steps.js'
import {competitionCabin,tripComputer} from '../raid/cabin.js'
import {maxiLower,louvredMirror} from '../wild/maxi/cabin.js'
import {maxiDash} from '../wild/maxi/dash.js'
import {bareCabin} from '../wild/stance.js'
import {forwardView} from '../coachworks/forwardView.js'
import {shellFor} from '../coachworks/profiles.js'
import {bonnetCoat} from '../roadCoat.js'
import {driverStation} from '../coachworks/dashboard.js'
import {parts} from '../../battle/breakage.js'
import {liftBonnet} from './attachments.js'
import {bonnetDamage} from './deformation.js'
import {fracturedPane} from './windscreenDamage.js'
import * as THREE from 'three'
import { batch, cabinMaterials, group } from './cabParts.js'
import { makeInstruments } from './cabDials.js'
import { column, dashboard, steering } from './cabFittings.js'
import { glassAndTrim, rearview } from './cabGlass.js'
import { lowerCabin } from './cabLower.js'
import { wiperAssembly,linkageFor } from './linkage.js'
import { exposure } from './exposure.js'
import { rainOnGlass } from './beads.js'
import { perch, rollingMotion, driverEye } from '../../drivingViews.js'
import { moveEye } from '../../onboardMotion.js'
import { driver } from './driver.js'
import { cabinDoors } from '../doors/cabin.js'
import {loganCabin} from '../logan/cockpit.js'

// The near pass hides the exterior to avoid a second windscreen. When the
// bonnet leaves, project the live engine (or 1100's spare wheel) instead.
// Share the dented buffers and the motor's moving mounts with the exterior.
function engineView(cabin,hood,family){
  const bay=group(family?hood:cabin)
  bay.name='View into front compartment'
  if(!family){
    const stretch=1.61/1.153
    bay.position.set(.34,-1.132,-1.02+.833*stretch)
    bay.scale.z=stretch
  }
  let exterior
  const links=[]
  function project(source,parent){
    const target=source.isMesh?new THREE.Mesh(source.geometry,source.material):new THREE.Group()
    target.name=source.name
    parent.add(target)
    links.push([source,target])
    for(const child of source.children)project(child,target)
  }
  return {
    bind(external){
      exterior=external
      links.length=0
      bay.clear()
    },
    update(c){
      const open=!!(c?.missing&parts.bonnet)
      if(!family)hood.visible=!open
      bay.visible=open
      if(!open)return
      if(!links.length&&exterior?.frontBay)project(exterior.frontBay,bay)
      for(const [source,target] of links){
        target.position.copy(source.position)
        target.quaternion.copy(source.quaternion)
        target.scale.copy(source.scale)
        target.visible=source.visible
      }
    }
  }
}

function standardCabin(cabin,hood,m,entry){
  const family=entry?.family,raid=!!entry?.raid,maxi=entry?.wild==='maxi',bare=bareCabin(entry)
  const late=!!entry?.cn4
  if(entry?.wild==='varf')m.carbon=true
  if(late)lateMaterials(m)
  const fixed=group(cabin)
  if(!family&&!late)dashboard(fixed, m)
  const pilot=entry?.militie?radioSet(fixed,m):null
  const doors=cabinDoors(cabin,fixed,m,family)
  const shifter=bare?maxiLower(fixed,m,cabin,doors,maxi):lowerCabin(fixed,m,cabin,family,raid,doors,late)
  const wings=entry?.battle&&!family?group(cabin):null
  const screenFilm=glassAndTrim(fixed,m,entry,hood,wings,doors)
  if(!family)batch(hood)
  if(wings)batch(wings)
  const creaseWings=wings?bonnetDamage(wings):null
  const {wheel,swing} = steering(cabin, fixed, m,family,raid||bare,true,late)
  const instruments = bare?maxiDash(fixed,cabin,m,bare):late?lateStation(fixed,cabin,m):family?driverStation(fixed,cabin,m,family,raid):makeInstruments(fixed, cabin, m, column, -.252, -.769, -.285,entry?.works,entry?.gordini,entry?.wild==='lup')
  const { mirror, outside, setMirror, updateMirror } = rearview(cabin, m, family)
  if(maxi)louvredMirror(mirror)
  doors.mount(outside)
  const rallyEquipment=raid?competitionCabin(fixed,cabin,m):bare?tripComputer(fixed,m):null
  batch(fixed)
  const dents=family?forwardView(hood,m,entry):bonnetDamage(hood)
  return {doors,shifter,screenFilm,creaseWings,wheel,swing,instruments,mirror,outside,setMirror,updateMirror,pilot,
    rallyEquipment,dents,mirrorAt:[.352,.186,-.346]}
}

/** Dedicated near-field pass with a matching road-view projection. */
export const createCockpit=whole(cockpitSteps)
export function* cockpitSteps(entry) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(60.5, 16 / 9, .022, 4)
  const eye=new THREE.Vector3()
  const cabin = group(scene)
  const m = cabinMaterials()
  if(entry?.colour)m.paint.color.set(entry.colour)
  const family=entry?.family,link=linkageFor(family)
  const {rail:mount,origin}=perch(family)
  const hood=group(cabin)
  const {doors,shifter,screenFilm,creaseWings,wheel,swing,instruments,mirror,outside,setMirror,updateMirror,
    rallyEquipment,dents,mirrorAt,sit,pilot}=(family==='logan'?loganCabin:standardCabin)(cabin,hood,m,entry)
  yield
  const glass=fracturedPane(cabin,(u,t)=>link.onScreen(u,t,-.002))
  const bay=engineView(cabin,hood,family)
  yield
  const sweepScreen=wiperAssembly(cabin,link.pane,link,family==='pickup'||family==='logan'||!!entry?.cn4)
  const beads=rainOnGlass(cabin,link)
  const pose=driver(cabin,wheel,m,!!entry?.militie)
  yield

  const lightCabin=exposure(scene,cabin,origin)
  yield
  const dirt=bonnetCoat(m.bonnetColours,entry,shellFor(entry))

  let mounted=false
  function resize(aspect,shoulder=mounted) {
    camera.aspect = Math.max(.25, aspect || 16 / 9)
    mounted=shoulder
    camera.fov=shoulder?mount.fov:60.5
    if(shoulder){
      camera.position.copy(eye.set(mount.x,mount.y,mount.z))
      mirror.position.set(...mirrorAt)
      mirror.scale.setScalar(1)
      mirror.rotation.y=-.19
      camera.updateProjectionMatrix()
      return
    }
    camera.position.copy(eye.set(driverEye.x,driverEye.y,driverEye.z))
    camera.updateProjectionMatrix()
    // Move the glass toward the center on narrow viewports to keep the full reflection.
    mirror.position.set(camera.position.x+.335 * Math.min(.86, .301 * camera.aspect), .132, -.216)
    mirror.scale.setScalar(Math.min(.67, .62 * camera.aspect))
    mirror.rotation.y = -Math.min(.18, camera.aspect * .13)
  }

  function update(view={}) {
    const {
    steeringAngle = 0, speed = 0, rpm = 0, roll = 0, pitch = 0, heave = 0, lift = 0,
    aspect = camera.aspect, time = 0, throttle = 0, brake = 0, shake = 1, sweep = 0,
    rain = 0, rainClock = 0, lateral = 0, forward = 0, shakeSpeed = 0, background, odometer = 0, cover = 0,
    look = 0, lights = false, handbrake = false, shoulder=false,
    }=view
    if (aspect !== camera.aspect||shoulder!==mounted) resize(aspect,shoulder)
    sit?.(shoulder)
    camera.position.copy(eye)
    camera.rotation.set(shoulder?-mount.pitch:-driverEye.pitch,shoulder?-mount.yaw:-look,0,'YXZ')
    moveEye(camera,view.recoil,shake,shoulder)
    const vib = (.00011 + throttle * .00029) * Math.min(1, rpm / 850) * rollingMotion(speed)
    cabin.position.x = THREE.MathUtils.clamp(roll * .12, -.014, .014) * shake
    cabin.position.y = (THREE.MathUtils.clamp((heave-lift) * .21 + shakeSpeed*.018, -.013, .013) + Math.sin(time * 117) * vib) * shake
    cabin.position.z = (.004 * brake - .002 * throttle - .0013*forward) * shake
    cabin.rotation.x = THREE.MathUtils.clamp(pitch * .085, -.009, .009) * shake
    cabin.rotation.z = -THREE.MathUtils.clamp(roll * .11, -.012, .012) * shake
    if(shoulder){
      cabin.position.multiplyScalar(.16)
      cabin.rotation.x*=.14
      cabin.rotation.z*=.14
    }
    // The rack and the steering wheel have a single angle source. Rotate in
    // the local plane of the rim, keeping the column and key stationary.
    wheel.rotation.z = -steeringAngle
    pose(view,shifter(view))
    swing(rainClock,forward,lateral,shakeSpeed)
    pilot?.(!!view.beacon)
    dents(view.condition)
    creaseWings?.(view.condition)
    bay.update(view.condition)
    if(!family)liftBonnet(hood,view.condition)
    glass(view.condition)
    sweepScreen(sweep)
    screenFilm(view)
    dirt(view.film)
    beads(rain,rainClock,sweep,speed,lateral,background,cover,view.screen?.washAt)
    updateMirror(view)
    doors.update(view.condition,view.doors)
    rallyEquipment?.(view)
    instruments(time, Math.abs(speed), rpm, throttle, roll, odometer, lights, handbrake, view.litres, view.condition,view.fourWheelDrive,view.boost)
  }
  resize(camera.aspect)
  update()
  return { scene, camera, update, resize, setMirror, lightCabin, mirror, outside,bindExterior:bay.bind }
}
