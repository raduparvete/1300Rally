import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {RaceFilm,startLength,finishLength,finishClock} from '../src/raceFilm.js'
import {RallyTape,TapeReader} from '../src/replay.js'
import {Vehicle} from '../src/physics.js'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {driverInput} from '../tools/pilot.js'
import {placeCar,frameSubject} from '../src/photography.js'
import {tyreKeys} from '../src/tyreSets.js'

const state=v=>structuredClone({...v,track:null,spec:null,climate:null})
// Coștila ends on a loose bend that no car takes at 80 km/h.
function crossing(track,speed=track.id==='costila'?13:23){
  const v=new Vehicle(track,cars[1].dynamics), tape=new RallyTape()
  v.recover(track.length-(track.id==='costila'?48:69))
  v.condition.lamps=2
  v.condition.corners[1].damper=.32
  v.penalty=5
  v.u=speed
  v.gear=3
  v.rpm=v.wheelRpm(v.u,3)
  for(const t of v.tyres)t.speed=v.u
  while(!v.finished&&tape.tick<1600)tape.advance(v,driverInput(v,speed))
  assert.ok(v.finished)
  return {v,tape}
}

test('the approach rolls to the start under braking without spending race fuel or time',()=>{
  for(const track of stages)for(const car of cars){
    const live=new Vehicle(track,car.dynamics),before=state(live)
    const film=new RaceFilm('start',live)
    assert.equal(film.length,startLength)
    const approach=film.sample(0).v, braking=film.sample(3).v, stopped=film.sample(4.9).v
    assert.ok(approach.s<-14&&approach.speed>25)
    assert.ok(braking.brake>0&&braking.speed<approach.speed&&braking.speed>1)
    assert.ok(stopped.speed<.2&&Math.abs(stopped.s)<.01)
    assert.ok(film.sample(5.96).v.rpm>stopped.rpm+1000)
    assert.equal(film.sample(startLength).v.s,0)
    assert.deepEqual(state(live),before)
  }
})

test('the car rolls up along the road and stops square on the line, also out of a bend',()=>{
  for(const track of stages)for(const car of cars){
    const film=new RaceFilm('start',new Vehicle(track,car.dynamics))
    for(let t=0;t<startLength;t+=.2){
      const {v}=film.sample(t),where=`${track.id} ${car.id} at ${t.toFixed(1)} s`
      assert.ok(Math.abs(v.offset)<.5,`${where} is ${v.offset.toFixed(2)} m beside the middle of the road`)
      if(t>4.8)assert.ok(Math.abs(v.offset)<.35&&Math.abs(v.yaw)<.06,`${where} stands ${v.offset.toFixed(2)} m off and ${(57.3*v.yaw).toFixed(1)} degrees askew`)
    }
  }
})

test('on snow the car also comes to rest at the line on tyres with little bite',()=>{
  const track=stages.find(t=>t.winter)
  for(const car of cars)for(const tyreSet of tyreKeys){
    const film=new RaceFilm('start',new Vehicle(track,{...car.dynamics,tyreSet}))
    const approach=film.sample(0).v,stopped=film.sample(4.9).v
    assert.ok(approach.speed>18&&approach.s<-14,`${car.id} ${tyreSet} ${approach.speed.toFixed(1)} km/h at ${approach.s.toFixed(1)}`)
    assert.ok(stopped.speed<.2&&Math.abs(stopped.s)<.01,`${car.id} ${tyreSet} still does ${stopped.speed.toFixed(2)} km/h`)
  }
})

test('the slow pan crosses the line on the original tick, then coasts independently',()=>{
  for(const track of stages){
    const {v,tape}=crossing(track),before=state(v),ticks=tape.tick
    const film=new RaceFilm('finish',v,tape),ref=new TapeReader(tape)
    for(const t of [0,.9,1.6,2.1,2.92,1.2,2.75]){
      const {tick,v:playing,rate}=film.sample(t)
      assert.equal(tick,ticks+Math.round(120*finishClock(t).source))
      assert.deepEqual(state(playing),state(ref.atTick(tick)))
      if(t===2.92){
        assert.equal(rate,.43)
        assert.deepEqual(state(playing),before)
      }
    }
    const last=film.sample(finishLength).v
    assert.ok(last.s>track.length+20&&last.speed<v.speed)
    assert.equal(last.condition.lamps,2)
    assert.equal(tape.tick,ticks)
    assert.deepEqual(state(v),before)
  }
})
test('camera moves keep their subject in the frame and the timing banners inside the first shot',()=>{
  const model=new T.Group(),c=new T.PerspectiveCamera(54,16/9,.05,1600)
  for(const track of stages){
    const {v,tape}=crossing(track)
    const start=new RaceFilm('start',new Vehicle(track,cars[0].dynamics))
    for(const movie of [start,new RaceFilm('finish',v,tape)]){
      for(let i=0;i<80;i++){
        const {shot,v:take,cut}=movie.sample(i*movie.length/80)
        placeCar(model,take)
        for(const aspect of [800/906,16/9,2.3]){
          c.aspect=aspect
          shot.place(c,model,take)
          c.updateProjectionMatrix()
          frameSubject(c,shot)
          c.updateMatrixWorld()
          const target=shot.target.clone().project(c)
          assert.ok(Math.abs(target.x)<.5&&Math.abs(target.y)<.2&&target.z<1)
          assert.ok(shot.focus>.4&&Number.isFinite(shot.mic.radial))
          if(!movie.start&&cut===1){
            for(const z of [-2.16,2.16])for(const x of [-.813,.813]){
              const edge=new T.Vector3(x,.41,z).applyQuaternion(model.quaternion).add(model.position).project(c)
              assert.ok(Math.abs(edge.x)<.93,track.id+' bumper outside frame')
            }
          }
          if(!cut){
            const q=track.sample(movie.start?9:track.length)
            const gate=new T.Vector3(q.x,q.y+5,q.z).project(c)
            assert.ok(Math.abs(gate.y)<.84,track.id+' banner at '+i+' → '+gate.y)
          }
        }
      }
    }
  }
})
