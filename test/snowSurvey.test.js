import test from 'node:test'
import assert from 'node:assert/strict'
import {stages} from '../src/stages.js'
import {snowAt,bankHeight,newSnow} from '../src/snow.js'
import {snowSurvey,readSnow,lanes,reach,perMetre} from '../src/world/winter/snowSurvey.js'
import {FieldPrints,size,cells} from '../src/world/winter/fieldPrints.js'
import {random} from '../src/noise.js'

const track=stages.find(t=>t.winter),shares=['packed','loose','slush','ice','mud']

test('the snow on the picture is the snow under the tyres',()=>{
  const field=snowSurvey(track),felt=newSnow(),seen={},r=random(77)
  // Exactly, wherever the survey took a sample.
  for(let k=0;k<4000;k++){
    const s=field.from+Math.round((r()*(track.length-10)-field.from)*perMetre)/perMetre
    const d=(Math.floor(r()*lanes)/(lanes-1)*2-1)*reach
    snowAt(track,s,d,felt);readSnow(field,s,d,seen)
    for(const name of shares)assert.ok(Math.abs(seen[name]-felt[name])<1/64,`${name} at ${s}, ${d}: ${seen[name]} and ${felt[name]}`)
    assert.ok(Math.abs(seen.bank-Math.min(.5,bankHeight(track,s,d)))<1/64)
  }
  // And very nearly so between the samples, where any wheel may stand.
  let sum=0,far=0
  const n=6000
  for(let k=0;k<n;k++){
    const s=r()*track.length,d=(r()*2-1)*2.9
    snowAt(track,s,d,felt);readSnow(field,s,d,seen)
    const gap=Math.max(...shares.map(name=>Math.abs(seen[name]-felt[name])))
    sum+=gap
    if(gap>.1)far++
  }
  assert.ok(sum/n<1/40,`mean ${sum/n}`)
  assert.ok(far/n<.03,`${far} of ${n}`)
})

const half=track.width/2
const wheels=(s,d,more={})=>({time:s,history:'run',tyres:[-.66,.66,-.66,.66].map((x,i)=>({station:s+(i<2?1.2:-1.2),across:d+x,normal:.3,...more}))})
const place=(s,d)=>{const p=track.sample(s);return [p.x+Math.cos(p.heading)*d,p.z+Math.sin(p.heading)*d]}

test('a car leaves its tracks in the snow beyond the bank, and only there',()=>{
  const prints=new FieldPrints(track)
  for(let s=2500;s<2512;s+=.09)prints.update(wheels(s,1))
  assert.equal(prints.uniforms.fieldMarks.value,0,'the road keeps its own tracks')
  for(let s=2500;s<2512;s+=.09)prints.update(wheels(s,half+6))
  assert.equal(prints.uniforms.fieldMarks.value,1)
  for(let s=2502;s<2508;s+=.37){
    assert.ok(prints.at(...place(s,half+5.34))>.6,`left track at ${s}`)
    assert.ok(prints.at(...place(s,half+6.66))>.6,`right track at ${s}`)
    assert.equal(prints.at(...place(s,half+6)),0,'nothing between the wheels')
  }
  // The sheet repeats. The same spot of the next tile must stay clean.
  const [x,z]=place(2505,half+5.34)
  assert.equal(prints.at(x+size/cells,z),0)
  assert.equal(prints.at(x,z-size/cells),0)
})
test('a jump, a lost wheel or a new run leaves no false track',()=>{
  const prints=new FieldPrints(track)
  prints.update(wheels(2500,half+6))
  prints.update(wheels(2540,half+6))
  assert.equal(prints.uniforms.fieldMarks.value,0,'a recovery is not a drive')
  for(let s=2541;s<2545;s+=.1)prints.update(wheels(s,half+6,{normal:0}))
  assert.equal(prints.uniforms.fieldMarks.value,0,'wheels in the air')
  for(let s=2545;s<2550;s+=.1)prints.update(wheels(s,half+6))
  assert.ok(prints.at(...place(2547,half+5.34))>.6)
  prints.update({...wheels(2500,0),time:0,history:'again'})
  assert.equal(prints.uniforms.fieldMarks.value,0)
  assert.equal(prints.at(...place(2547,half+5.34)),0)
  prints.dispose()
})
