import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,FogExp2} from 'three'
import {Daylight} from '../src/daylight.js'
import {raceWeather,forecastLabel,forecastAt,updateConditions} from '../src/forecast.js'
import {sampleFilm,waterCall} from '../src/hydrology.js'
import {springRunoff} from '../src/surface.js'
import {localWeather} from '../src/climate.js'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {RallyTape,TapeReader} from '../src/replay.js'
import {classify,timesKey,lineKey,eventKey,rallyKey} from '../src/timing.js'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'
import {BattleRace} from '../src/battle/race.js'
import {battleKey,battleMenu} from '../src/battle/menu.js'
import {resultsScreen,stagesScreen} from '../src/menus.js'

const roads=[...stages,...battleTracks],car=cars[0]
test('the spring still flows after a clearing while adjoining ridge tarmac and rain pools dry',()=>{
  const t=stages.find(t=>t.id==='transalpina'),clear={dynamic:true,drying:.79,ridgeSoak:0}
  const [s,x,,,skew]=springRunoff
  for(const d of [-1.4,.15,1.4]){
    const a=s+(d-x)*skew
    assert.ok(sampleFilm(t,a,d,.03,clear)>.78)
    assert.ok(sampleFilm(t,a+8,d,.03,clear)<.03)
  }
  assert.equal(waterCall(t,{s:s-5,len:20},.03,clear),springRunoff)
  assert.equal(waterCall(t,{s:2856,len:20},.03,clear),null)
  assert.equal(waterCall(t,{s:s-5,len:20},0),null)
})
test('every selectable forecast moves across the stage, followed by draining and cooler air',()=>{
  const labels=new Set()
  for(const t of roads){
    labels.add(forecastLabel(t))
    // The label is all a driver has to choose tyres by.
    assert.match(forecastLabel(t),/rain|drizzle|shower|squall|flurries|snow/i,t.id)
    // Below freezing the same fronts bring snow in place of rain.
    const falls=c=>t.winter?c.snow:c.rain
    const base=localWeather(t),plan=raceWeather(t,true)
    assert.equal(raceWeather(t),base)
    assert.equal(raceWeather(t,false),base)
    assert.equal(raceWeather(t,true),plan)
    assert.ok(Object.isFrozen(plan)&&!base.plan)
    assert.equal(forecastAt(base,33),base)
    let shower=0,dry=1,cold=base.air,clear=0,fog=0,previous=plan
    for(let i=0;i<1000;i++){
      const c=forecastAt(plan,i/5)
      assert.ok(c.rain>=0&&c.rain<=1&&c.wetness>=0&&c.wetness<=1&&c.drying>=0&&c.drying<1)
      assert.ok(c.drift>=previous.drift&&Math.abs(c.wetness-previous.wetness)<.05)
      previous=c
      if(t.winter)assert.ok(c.rain===0&&Math.abs(c.wetness-base.wetness)<1e-6&&c.snow>=0&&c.snow<=1)
      shower=Math.max(shower,falls(c))
      dry=Math.min(falls(c),dry)
      cold=Math.min(cold,c.air)
      clear=Math.max(c.drying,clear)
      fog=Math.max(c.fogBank,fog)
    }
    assert.ok(shower>.6&&dry===0&&cold<base.air-1&&clear>.3&&fog>.5,t.name)
    assert.ok(Number.isFinite(forecastAt(plan,3600).wind))
  }
  assert.equal(labels.size,roads.length)
})

test('the shower ends before the road dries, first in the tyre lines',()=>{
  const t=stages.find(t=>t.id==='dobrogea'),plan=raceWeather(t,true)
  const rain=forecastAt(plan,36),clear=forecastAt(plan,98)
  assert.ok(!plan.wetness&&rain.rain>.9&&rain.wetness>.7)
  assert.ok(!clear.rain&&clear.wetness>.08&&clear.wetness<rain.wetness)
  const film=x=>sampleFilm(t,0,x,clear.wetness,clear)
  assert.ok(film(.72)<film(0)*.8&&film(.72)===film(-.72))
})

test('a changing sky has the same light, cloud and mist after a backwards cut',()=>{
  for(const t of roads){
    const p=raceWeather(t,true)
    const scene={fog:new FogExp2(p.fog,p.density)},sun={color:new Color()},bounce={color:new Color()}
    const sky=new Daylight(t,p,scene,sun,bounce)
    const sample=seconds=>[structuredClone(sky.sample(12,seconds)),scene.fog.color.getHex(),scene.fog.density,sun.intensity,bounce.color.getHex()]
    const start=sample(0),storm=sample(39)
    sample(185)
    assert.deepEqual(sample(39),storm)
    assert.deepEqual(sample(0),start)
    assert.notEqual(storm[3],start[3])
  }
})

test('the forecast follows physics through a tape seek and ignores countdown time and penalties',()=>{
  const t=stages[2],plan=raceWeather(t,true),v=new Vehicle(t,car.dynamics,plan)
  const tape=new RallyTape(),input=neutralInput()
  v.wiper.step(20,0)
  v.penalty=9;updateConditions(v)
  assert.equal(v.climate.rain,0)
  v.elapsed=18;updateConditions(v)
  for(let i=0;i<485;i++)tape.advance(v,input)
  const reader=new TapeReader(tape),finish={...v.climate}
  const a=reader.atTick(485)
  assert.ok(a.wiper.rain>0&&a.wiper.rain===finish.rain)
  assert.equal(a.tyres[1].ambient,a.climate.air)
  assert.ok(reader.atTick(11).climate.rain<finish.rain)
  assert.deepEqual(reader.atTick(485).climate,finish)
  assert.notEqual(a.climate,v.climate)
  assert.deepEqual(v.climate,finish)
  assert.equal(plan.rain,0)
})

test('the grid and all its drivers start on one forecast, with isolated records and ghosts',()=>{
  assert.equal(timesKey(car),timesKey(car,false))
  assert.notEqual(timesKey(car),timesKey(car,true))
  assert.notEqual(lineKey(car,stages[0]),lineKey(car,stages[0],true))
  for(const dynamic of [true,false]){
    // Rally Battle keeps the choice on its own screen. For a stage it stands
    // in the setup, and the list only shows the best time of that weather.
    const pick={car:battleCars[0],track:battleTracks[0],difficulty:1,dynamic}
    assert.match(battleMenu(pick,{}),new RegExp(`data-act="weather" aria-pressed="${dynamic}"`))
    for(const full of [false,true])assert.doesNotMatch(stagesScreen(full,{},car,dynamic),/data-act="weather"/)
  }
  for(const track of battleTracks){
    const pick={car:battleCars[0],track,difficulty:1}
    const opts={...pick,dynamic:true,climate:raceWeather(track,true)}
    assert.notEqual(battleKey(pick),battleKey(opts))
    assert.ok(battleMenu(opts,{}).includes(forecastLabel(track)))
    const race=new BattleRace(opts)
    for(const entry of race.entries){
      const car=entry.vehicle
      car.elapsed=27;updateConditions(car)
      assert.notEqual(car.climate,opts.climate)
      assert.deepEqual(car.climate,forecastAt(opts.climate,27))
    }
  }
})
test('each Full Rally leg can change forecast without combining unlike totals or changing old records',()=>{
  const past={time:300,splits:[50,50,50,50,50,50]},book={[rallyKey]:past}
  const v={track:stages[0],time:43,splits:[14,30],climate:{dynamic:true}}
  const change=[true,false,true,false,true,false],opposite=change.map(x=>!x)
  assert.equal(eventKey([false,false],6),rallyKey)
  assert.equal(eventKey([true,true],6),rallyKey)
  const score=classify(v,book,true,[43],6,[true])
  const menu=resultsScreen(v,true,score,0,124)
  assert.match(menu,/Next · Păltiniș/)
  assert.match(menu,/aria-pressed="true" aria-keyshortcuts="W"/)
  const times=[43,43,43,43,43,43]
  const mixed=classify({...v,track:stages.at(-1)},book,true,times,6,change)
  assert.equal(book[rallyKey],past)
  assert.equal(book[eventKey(change,6)].time,258)
  assert.equal(mixed.rallyBest,true)
  assert.equal(book[eventKey(opposite,6)],undefined)
  assert.doesNotMatch(resultsScreen(v,true,mixed,5,111),/legWeather/)
  assert.doesNotMatch(resultsScreen(v,false,score,0,111),/legWeather/)
})
