import {roadsideSteps} from './roadside.js'
import {inSteps} from '../steps.js'
import {assetURL} from '../assetBytes.js'
import {makeSpectators} from './spectatorView.js'
import {crowdPlan} from '../spectators.js'
import {propMotion} from './propMotion.js';
import {Course} from '../scenery.js';
import * as THREE from 'three';
import { Details,random } from './core.js';
import { makeSky } from './sky.js';
import { groundSteps } from './terrain.js';
import {horizonSteps} from './horizon.js'
import {distantShadows} from './distantShadows.js'
import {bodyLight,lampsOver} from './canopy.js'
import { roadSteps } from './road.js';
import { floraSteps } from './flora.js';
import {setPlantView} from './plantVisibility.js'
import { makeCableway } from './cableway.js';
import { makeCables } from './wire.js';
import { localWeather } from '../climate.js';
import { makeLampRig } from './lamps.js';
import { sightLines } from './linesOfSight.js'
import {reflectionLayer} from './probe.js'
import {waterLayer} from './wetMirror.js'
import {MirrorDetail} from './mirrorDetail.js'
export const createWorld=(...args)=>inSteps(worldSteps(...args))
export function* worldSteps(scene,track,climate=localWeather(track),{survey,stones,wood,trees,yards,faces,at=()=>{}}={}) {
  const group=new THREE.Group(),chunks=[];
  group.name='Stage '+track.name;
  scene.add(group);
  const loader=new THREE.LoadingManager().setURLModifier(assetURL);
  const ready=new Promise((resolve,reject)=>{
    loader.onLoad=resolve;
    loader.onError=()=>reject(new Error('A surface texture could not be decoded'));
  });
  loader.itemStart('stage');
  const w={
    track,scene,group,climate,loader,survey,stones,wood,trees,yards,alpine:track.id==='balea',forest:track.id==='santa',
    gorge:track.id==='bicaz',lush:track.id==='bicaz'||!!track.dam,dam:track.dam,steppe:track.id==='dobrogea',pass:track.id==='transalpina',bucegi:track.id==='costila',poiana:track.id==='poiana',
    gravel:track.surface==='gravel',buildings:[],sightLines:[],mirrorDetail:new MirrorDetail(),
    shadowCentre:new THREE.Vector2(.5,.5),
    range:track.id==='balea'?1020:track.id==='santa'?365:track.id==='bicaz'?538:track.id==='dobrogea'?1230:track.id==='transalpina'?1210:track.dam?860:track.id==='costila'?1260:730,
    rand:random(track.length+961),
    put(mesh,range,always=false,mirrorRange=Infinity) {
      const bound=mesh.boundingSphere||mesh.geometry.boundingSphere;
      const reflected=mesh.layers.mask&((1<<reflectionLayer)|(1<<waterLayer))
      const nearSq=(mirrorRange+bound.radius)**2
      chunks.push({mesh,range,always,center:bound.center,radius:bound.radius,nearSq,reflected});
      mesh.matrixAutoUpdate=false;
      group.add(mesh);
    }
  };
  w.details=new Details(w);
  w.cables=makeCables(w);
  makeLampRig(w);
  makeSky(w);
  yield;
  // The water and paint probes have no full-screen integration pass. Give the
  // reflected road, trees and sky the visibility of the surrounding bank.
  let clearDensity,reflectionFar=survey?4200:165
  function reflectedAir(active){
    if(!climate.inversion)return
    const cover=active?1-climate.opening:0
    if(active)clearDensity=scene.fog.density
    scene.fog.density=active?Math.hypot(clearDensity,.0124*cover):clearDensity
    w.hazeSky(cover)
  }
  yield* groundSteps(w);
  at(.42);
  w.solar=yield* horizonSteps(w)
  Object.assign(w.lampUniforms,w.solar?.uniforms)
  w.course=new Course(w.ground,w.creek);
  yield* roadSteps(w);
  at(.57);
  yield* roadsideSteps(w);
  yield* floraSteps(w);
  at(.92);
  if(w.canopy){
    w.lampUniforms.canopyCover={value:w.canopy.map}
    w.lampUniforms.canopyFrame={value:w.canopy.frame}
  }
  if(w.alpine)makeCableway(w);
  yield;
  w.cables.finish();
  yield;
  w.details.finish();
  yield;
  if(!track.layby){
    w.course.crowd=crowdPlan(track,w.course);
    yield;
    if(faces)yield* makeSpectators(w,faces);
  }
  yield;
  w.moveProps=propMotion(w.course);
  yield;
  w.distanceSun=distantShadows(track,chunks)
  loader.itemEnd('stage');
  let blocked
  return {
    ready,lightAt:bodyLight(w),lampsAt:lampsOver(w),updateSun:w.distanceSun?.update,
    fitLighting:w.fitLighting,lamps:w.lampUniforms,shadowCentre:w.shadowCentre,canopy:w.canopy,
    blocked(eye,target){
      blocked??=sightLines(w)
      return blocked(eye,target)
    },
    ground:w.ground,
    course:w.course,
    get reflectionFar(){return reflectionFar},
    prepare(renderer){return w.prepareWoodland?.(renderer)},
    capturing(enabled){
      reflectedAir(enabled)
      w.captureSky(enabled);
      w.captureTrees(enabled);
    },
    rearView(enabled){
      if(enabled)w.shallows?.reset()
      w.captureTrees?.(enabled)
      if(enabled)w.mirrorDetail.enter()
      else w.mirrorDetail.leave()
    },
    paths:w.paths,
    shallows:w.shallows,
    reflect(renderer,camera,s,quality,car,tier=0,showCar=true){
      if(!w.shallows||climate.dynamic&&climate.wetness<.018&&track.id!=='transalpina')return
      reflectedAir(true)
      try{
        w.shallows.capture(renderer,w,camera,s,quality,car,tier,showCar)
      }finally{reflectedAir(false)}
    },
    update(s,dt,camera,quality,car,view,mode,lights,vehicle,pack){
      w.wake.update(climate,view,car,vehicle,pack)
      w.showCuttings?.(view.history,view.time,s,camera.position)
      if(!track.circuit&&!view.excursion&&(track.winter||!view.field))w.paths?.update(s,view);
      w.fieldPrints?.update(view);
      const propsChanged=w.moveProps?.(view.wreckage,view.debris);
      w.disturbStream?.(view.excursion,view.time);
      const railsChanged=w.moveRails?.(view.barriers,view.time);
      w.moveCrowd?.(camera,car,view,quality);
      if(w.roadFilm){
        w.roadFilm.weatherWetness.value=climate.wetness
        w.roadFilm.drain.value.set(climate.drying,climate.ridgeSoak)
        if(w.wetStone)for(const m of w.wetStone)m.roughness=.98-.32*climate.wetness
      }
      w.updateSky?.();
      w.move?.(dt,view.rainClock);
      w.updateCircuit?.(view,camera);
      w.waveFlags?.(s,view.rainClock);
      w.windSock?.(view.rainClock)
      w.aimLights(dt,car,view,mode,lights);
      w.updateWoodland?.(dt,camera,quality,view.rainClock,
        mode===2&&(view.excursion||view.field)?camera.position.distanceTo(car.position)-1.12:0);
      w.shallows?.reset();
      const lod=setPlantView(w,camera,quality);
      if(climate.inversion){
        // In the small reflection cameras the air follows exp(-(d*k)^2).
        // Beyond 3.5/k less than five millionths of direct light remains.
        // Do not limit the actual camera, which can see *over* this fog.
        const density=Math.hypot(scene.fog.density,.0124*(1-climate.opening))
        reflectionFar=Math.min(4200,32*Math.ceil(3.5/(32*density)))
      }
      for(const q of chunks){
        const dist=q.range*(q.always?1:lod)+q.radius;
        const distance=camera.position.distanceToSquared(q.center);
        q.mesh.visible=distance<dist*dist;
        if(q.reflected&&(q.nearSq!==Infinity||climate.inversion)){
          const reach=reflectionFar+q.radius+16
          if(distance<q.nearSq&&(!climate.inversion||distance<reach*reach))q.mesh.layers.mask|=q.reflected
          else q.mesh.layers.mask&=~q.reflected
        }
      }
      return propsChanged||railsChanged
    },
    dispose(){
      w.mirrorDetail.dispose()
      w.shallows?.dispose();
      w.cloudField?.dispose();
      w.cover?.dispose();
      w.scarp?.map.dispose();
      w.solar?.map.dispose()
      w.distanceSun?.dispose()
      w.disposeWoodland?.();
      const resources=new Set();
      w.disposeCrowd?.(resources);
      group.traverse(o=>{
        if(!o.isMesh)return;
        resources.add(o.geometry);
        resources.add(o.material);
        if(o.material.map)resources.add(o.material.map);
        for(const tex of Object.values(o.material)){
          if(tex?.isTexture&&!tex.isRenderTargetTexture)resources.add(tex);
        }
        for(const uniform of Object.values(o.material.uniforms||{})){
          if(uniform?.value?.isTexture && uniform.value!==scene.environment && !uniform.value.isRenderTargetTexture)resources.add(uniform.value);
        }
        if(o.material.uniforms?.pattern)resources.add(o.material.uniforms.pattern.value);
        if(o.isInstancedMesh)resources.add(o);
      });
      for(const r of resources)r.dispose();
      scene.remove(group);
    }
  };
}
