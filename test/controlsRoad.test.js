import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stages} from '../src/stages.js'
import {liaisonLength} from '../src/liaison.js'
import {point} from '../src/world/core.js'
import {makeGround} from '../src/world/terrain.js'
import {rangeSampler,mountainSampler} from '../src/world/relief.js'
import {localWeather} from '../src/climate.js'
import {within} from '../src/world/sighisoara/town.js'
import {build} from './stageWorld.js'

function terrain(track){
  if(track.winter||track.dam||track.hillclimb)return build(track)
  const read=id=>readFileSync(new URL('../public/topography/'+id+'.bin',import.meta.url))
  const {id}=track,forest=id==='santa',alpine=id==='balea'
  const survey=forest?null:rangeSampler(read(id).buffer,track.startAltitude)
  if(survey)survey.land=read(id+'-land')
  if(alpine)survey.incise=mountainSampler(read(id+'-relief').buffer)
  const w={track,survey,alpine,forest,gravel:forest,climate:localWeather(track),put(){}}
  makeGround(w)
  return w
}
// In the winter town houses and a stand of young spruces close the view,
// at Vidraru the forest does. A tree is taken as a cone of half the width
// of its boughs.
function screened(w,q){
  return w.houses?.some(h=>q.y<h.eave&&Math.hypot(h.b.x-q.x,h.b.z-q.z)<h.b.r&&within(h.ring,q.x,q.z))||
    w.firs?.some(t=>(t.kind<3||w.dam&&t.h>7)&&q.y>t.y+.1*t.h&&Math.hypot(t.x-q.x,t.z-q.z)<.13*t.h*(1-(q.y-t.y)/t.h))
}
for(const track of stages)test(track.name+' has a clear continuous road out of sight before and after timing',()=>{
  const w=terrain(track),half=track.width/2
  for(const [s,sign] of [[0,-1],[track.length,1]]){
    const p=track.sample(s)
    let last=p
    for(let i=1;i<=liaisonLength;i++){
      const segment=track.sample(s+sign*i)
      assert.ok(Math.abs(Math.hypot(segment.x-last.x,segment.z-last.z)-1)<1e-6)
      // Real roads bend where they like. A corner may follow once a car
      // has had room to stop, 140 m of it on snow and 40 m at the top of a
      // climb. Nobody drives the tracks below the start of one.
      const corner=track.winter&&i>140||track.dam&&i>70||track.hillclimb&&(sign<0||i>40)
      assert.ok(Math.abs(last.heading-segment.heading)<(corner?track.hillclimb?.095:.075:.035))
      assert.ok(Math.abs(last.slope-segment.slope)<.009)
      for(const d of [-half,0,half]){
        const v=point(segment,d)
        assert.ok(w.ground(v.x,v.z)<v.y-.047)
        assert.ok(Math.abs(w.nearest(v.x,v.z).s-segment.s)<(corner?.5:.25))
      }
      last=segment
    }
    // A town street may run on in plain sight if it is drawn on the ground,
    // all the way to the next junction.
    const plan=w.valley?.plan,on=plan&&[4,20,40,60,80].every(d=>plan.data&&plan.street(last.x+sign*d*Math.sin(last.heading),last.z-sign*d*Math.cos(last.heading))>.8)
    if(on)continue
    const eye=point(p,0,2.4)
    for(const d of [-half,0,half]){
      const end=point(last,d)
      let blocked=false
      for(let f=.01;f<.99;f+=.01){
        const q=eye.clone().lerp(end,f)
        if(w.ground(q.x,q.z)>q.y+.12||(track.winter||track.dam||track.hillclimb)&&screened(w,q)){blocked=true;break}
      }
      assert.ok(blocked,'A view from '+s+' can see the edge of the road')
    }
  }
})
