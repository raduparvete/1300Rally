import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {itinerary,placeName,roadSurvey,eventPhoto,distance} from '../src/itinerary.js'
import {paceNotes,rallyStages,stages} from '../src/stages.js'
import {stagesScreen,previewLivery,controlsFooter} from '../src/menus.js'
import {rallyCars as cars,inLivery,stepLivery} from '../src/cars/index.js'
import {battleCars} from '../src/battle/cars.js'
import {localWeather} from '../src/climate.js'

test('all route previews use playable footage for the selected paint and stage',()=>{
  const photos=new Set()
  const entries=[...cars.flatMap(base=>base.liveries.map(entry=>inLivery(base,entry.id))),...battleCars]
  for(const c of entries){
    const entry=c.livery
    const menus=[false,true].map(full=>stagesScreen(full,{},c))
    for(const [i,t] of stages.entries()){
      const src=eventPhoto(t,c)
      assert.ok(src.endsWith(t.id+'-'+entry.id+'.webp'))
      photos.add(src)
      const bytes=readFileSync(new URL('../public'+src,import.meta.url))
      assert.equal(bytes.toString('ascii',8,12),'WEBP')
      assert.equal(bytes.toString('ascii',12,16),'VP8 ')
      assert.equal(bytes.readUInt16LE(26),1920)
      assert.equal(bytes.readUInt16LE(28),1080)
      // The full rally leaves the hillclimbs out.
      for(const [full,html] of menus.entries()){
        const listed=!full||rallyStages.includes(t)
        assert.equal(html.includes(src),listed)
        assert.equal(html.includes('data-act="stage:'+i+'"'),listed)
        assert.equal(html.includes(t.name)&&html.includes(t.region),listed)
      }
    }
    assert.equal(menus[0].includes('>Hillclimb<'),true)
    assert.equal(menus[1].includes('>Hillclimb<'),false)
    assert.ok(menus[1].includes(distance(rallyStages.reduce((m,t)=>m+t.length,0))))
  }
  assert.equal(photos.size,entries.length*stages.length)
})

test('the route plan preserves the distance and orientation between any two points',()=>{
  for(const t of stages){
    const r=itinerary(t)
    for(let s=0;s<t.length;s+=13){
      const start=t.points[s],q=t.points[Math.min(s+128,t.length)]
      const a=r.map(s),b=r.map(q.s)
      const expected=r.scale*Math.hypot(start.x-q.x,start.z-q.z)
      const actual=Math.hypot(a.x-b.x,a.y-b.y)
      assert.ok(Math.abs(expected-actual)<.15)
      assert.ok(a.x>=10&&a.x<=410&&a.y>=10&&a.y<=60)
      const delta=t.points[Math.min(s+1,t.length)].y-start.y
      const next=r.profile(s+1).y-r.profile(s).y
      assert.ok(delta*next<=0)
    }
    assert.equal(r.map(0).y,r.map(t.length).y)
    assert.ok(r.map(0).x<r.map(t.length).x)
    assert.equal(r.sections[0].altitude,t.startAltitude)
    assert.equal(r.sections.at(-1).altitude,t.startAltitude+t.elevation)
    assert.deepEqual(r.sections.map(p=>p.s),[0,...t.splits,t.length])
    assert.deepEqual(r.sections.map(p=>placeName(p).split(' · ')[0]),['Start','Split 1','Split 2','Finish'])
    assert.ok(roadSurvey(t).includes(localWeather(t).name))
  }
})

test('the elevation cursor uses the real pace notes and clamps at timing gates',()=>{
  const t=stages[0],r=itinerary(t)
  assert.equal(r.hairpins.length,5)
  for(const n of t.notes){
    const point=r.location(n.s+n.len*.32)
    assert.ok(placeName(point).split(' · ').includes((n.hairpin?'Hairpin':n.severity)+' '+n.dir))
    assert.equal(point.grade,Math.round(t.sample(point.s).slope*100))
  }
  assert.deepEqual(r.location(-12),r.sections[0])
  assert.deepEqual(r.location(1e6),r.sections.at(-1))
  assert.equal(placeName(r.sections[2]),'Split 2')
  const hairpin=t.notes.find(n=>n.hairpin)
  assert.equal(placeName(r.location(hairpin.s)),'Hairpin right')
})

test('stage livery control follows the active entry without resetting the route preview',()=>{
  const number={}
  const photos=stages.map(()=>({}))
  const ui={
    querySelectorAll(selector){assert.equal(selector,'.stageShots img');return photos},
    querySelector(selector){assert.equal(selector,'.entryLine span:last-child');return number}
  }
  for(const entry of cars){
    let car=entry
    for(const paint of entry.liveries){
      for(const full of [true,false]){
        const dial=controlsFooter('stages',full,car)
        const change=car.liveries.length>1
        assert.equal(dial.includes('Previous livery'),change)
        assert.equal(dial.includes('Next livery'),change)
        if(change)assert.ok(dial.includes(paint.name))
      }
      previewLivery(ui,car)
      assert.equal(number.textContent,'#'+paint.number)
      assert.deepEqual(photos.map(img=>img.src),stages.map(track=>eventPhoto(track,car)))
      car=stepLivery(car,1)
    }
    assert.equal(car,entry)
  }
})

test('changing-radius bends agree with their steering, map and pace notes',()=>{
  let linked=0,tightens=0,opens=0
  for(const t of stages){
    for(const n of t.notes){
      if(!n.apex)continue
      const curv=f=>Math.abs(t.sample(n.s+n.len*f).curvature)
      const late=curv(.74)>curv(.26)
      assert.equal(late,n.apex>0)
      const peak=1/Math.max(...t.points.slice(n.s,n.s+n.len+1).map(p=>Math.abs(p.curvature)))
      assert.ok(Math.abs(peak/n.radius-1)<.021,'rated radius at '+n.s)
      for(let s=n.s+2;s<n.s+n.len-1;s++){
        const headingRate=(t.points[s+1].heading-t.points[s-1].heading)*.5
        assert.ok(Math.abs(t.points[s].curvature-headingRate)<.0014)
      }
      if(!n.modifier)continue
      assert.equal(n.modifier,late?'Tightens':'Opens')
      assert.ok(placeName(itinerary(t).location(n.s+10)).includes(n.modifier))
      if(late)tightens++
      else opens++
      const pair=paceNotes(t,n.s-11,23)
      if(pair.length===2&&pair[1].severity<=2)linked++
    }
  }
  assert.ok(tightens>=3&&opens>=3&&linked>0)
})
