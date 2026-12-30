import test from 'node:test'
import assert from 'node:assert/strict'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {cleanSetup,fitSetup,limits,presets,sameSetup,setupFor,setupName,stockSetup} from '../src/setup.js'
import {RallyTape,TapeReader} from '../src/replay.js'
import {classify,packLine,recordKey,unpackLine} from '../src/timing.js'
import {driverInput} from '../tools/pilot.js'

const spec=id=>cars.find(c=>c.id===id).dynamics
const winter=stages.find(t=>t.winter),asphalt=stages[0],gravel=stages[1]
const pad={width:60,length:4000,surface:'asphalt',splits:[],sample:()=>({slope:0,bank:0,curvature:0})}
const settings={transmission:'automatic',sensitivity:1}
const change=(track,values)=>({...stockSetup(track),...values})
const car=(id,track,values,course)=>new Vehicle(track,fitSetup(spec(id),change(track,values),track),undefined,course)

test('the standard setup is the car as it always was, on every stage',()=>{
  for(const c of cars)for(const track of stages){
    const stock=stockSetup(track)
    assert.equal(fitSetup(c.dynamics,stock,track),c.dynamics)
    assert.equal(fitSetup(c.dynamics,undefined,track),c.dynamics)
    assert.deepEqual(cleanSetup(stock,track),stock)
  }
  assert.deepEqual(stages.map(t=>stockSetup(t).tyres),['road','gravel','road','road','gravel','road','snow','road','gravel','road'])
})

test('damaged, partial or foreign saves fall back to values the car can use',()=>{
  const stock=stockSetup(winter)
  for(const raw of [null,undefined,'snow',42,[],{},{tyres:'slicks',height:'high',spring:null,damper:'x',bar:{}},
    {height:NaN,spring:[NaN,Infinity],damper:[],bar:[undefined,null]}])
    assert.deepEqual(cleanSetup(raw,winter),stock,JSON.stringify(raw))
  const wild=cleanSetup({tyres:'studded',height:900,spring:[3,1000],damper:[101.4,97.6],bar:['85',72.4]},winter)
  assert.deepEqual(wild,{tyres:'studded',height:limits.height[1],spring:[limits.spring[0],limits.spring[1]],damper:[100,100],bar:[80,80]})
  assert.equal(cleanSetup({height:-500},winter).height,limits.height[0])
  // Any saved setup must build a car that can drive.
  for(const c of cars){
    const v=new Vehicle(winter,fitSetup(c.dynamics,{tyres:'gravel',height:45,spring:[160,60],damper:[60,160],bar:[200,0]},winter))
    for(let i=0;i<240;i++)v.advance({...neutralInput(),gas:.6},settings)
    assert.ok(v.s>1&&Number.isFinite(v.heave)&&Math.abs(v.offset)<1,c.id)
  }
  // A save without setups, or with junk in their place, gives the standard one.
  for(const setups of [undefined,null,7,{},{'1300-17':null},{'1300-17':{sighisoara:false}}])
    assert.deepEqual(setupFor({setups},'1300-17',winter),stock)
})

test('a setup changes copies, never the car in the registry',()=>{
  const before=JSON.stringify(spec('1300-17'))
  const fitted=fitSetup(spec('1300-17'),change(asphalt,{tyres:'studded',height:30,bar:[120,80]}),asphalt)
  assert.notEqual(fitted,spec('1300-17'))
  assert.equal(JSON.stringify(spec('1300-17')),before)
  assert.equal(fitted.tyreSet,'studded')
})

test('ride height lifts the body and its centre of gravity, and trades droop for bump travel',()=>{
  const stock=car('1300-17',asphalt,{}),high=car('1300-17',asphalt,{height:40}),low=car('1300-17',asphalt,{height:-20})
  for(let i=0;i<120;i++)for(const v of [stock,high,low])v.advance(neutralInput(),settings)
  assert.ok(Math.abs(high.heave-stock.heave-.04)<.002&&Math.abs(low.heave-stock.heave+.02)<.002)
  assert.ok(Math.abs(high.spec.cgHeight-stock.spec.cgHeight-.04)<1e-6)
  assert.ok(Math.abs(high.spec.suspension.jounce-stock.spec.suspension.jounce-.04)<1e-9)
  assert.ok(high.spec.suspension.droop<stock.spec.suspension.droop)
  // The wheels stay on the road. Only the body moves.
  assert.ok(high.wheelDrop.every((d,i)=>Math.abs(d-stock.wheelDrop[i])<.002))
  // Its own weight still rests on the tyres.
  const load=v=>v.tyres.reduce((n,t)=>n+t.vertical,0)
  assert.ok(Math.abs(load(high)/load(stock)-1)<.01)
})

test('a raised car clears a ridge of snow that stops the standard one',()=>{
  const bank=.5,track={...winter,room:()=>25,passages:[],potholes:[],
    recce:{line:[[-500,1,0,0,0,0,bank],[9000,1,0,0,0,0,bank]],ice:[]}}
  const slowed=height=>{
    const v=car('1300-17',track,{height})
    v.recover(300,2.75);v.u=12
    let work=0
    for(let i=0;i<45;i++){v.advance({...neutralInput(),gas:.2},settings);work=Math.max(work,v.plough||0)}
    return work
  }
  const stock=slowed(0),high=slowed(45)
  assert.ok(stock>.02&&high<stock*.6,`${stock.toFixed(3)} against ${high.toFixed(3)}`)
})

// Hold the same speed and steering on a wide pad and let the car settle.
function corner(id,values){
  const v=car(id,pad,values),speed=16.5
  v.u=speed
  for(let i=0;i<120*6;i++){
    v.offset=v.yaw=0;v.s=100
    v.advance({...neutralInput(),analog:true,turn:Math.min(.95,i/240),gas:Math.max(0,Math.min(1,(speed-v.u)*.8+.24))},settings)
  }
  return {radius:v.u/v.rate,roll:Math.abs(v.ride.roll),g:v.u*v.rate/9.81}
}
test('anti-roll bars move the balance, springs hold the body flatter, a low car corners harder',()=>{
  for(const id of ['1300-17','1410-sport','1300-break','1304-r']){
    const stock=corner(id,{}),tell=(what,c)=>`${id}: ${what}, ${stock.radius.toFixed(2)} → ${c.radius.toFixed(2)} m`
    const stiff=corner(id,{bar:[200,100]}),off=corner(id,{bar:[0,100]}),rear=corner(id,{bar:[100,200]})
    const soft=corner(id,{spring:[60,60]}),low=corner(id,{height:-20}),high=corner(id,{height:45})
    assert.ok(stiff.radius>stock.radius*1.01,tell('a stiffer front bar pushes wide',stiff))
    assert.ok(off.radius<stock.radius*.98,tell('no front bar turns in',off))
    assert.ok(rear.radius<stock.radius*.995,tell('a stiffer rear bar turns in',rear))
    assert.ok(stiff.roll<stock.roll&&off.roll>stock.roll&&soft.roll>stock.roll*1.15,`${id} roll`)
    assert.ok(low.g>stock.g&&high.g<stock.g,`${id} grip with height`)
  }
})

test('softer shock absorbers let the wheels travel further after a drop',()=>{
  const travel=values=>{
    const v=car('1300-17',pad,values)
    v.ride.velocity=-.72
    let most=0
    for(let i=0;i<180;i++){v.advance(neutralInput(),settings);most=Math.max(most,...v.tyres.map(t=>t.compression))}
    return most
  }
  const stock=travel({}),soft=travel({damper:[60,60]}),stiff=travel({damper:[160,160]}),springs=travel({spring:[160,160]})
  assert.ok(soft>stock*1.06&&stiff<stock*.94&&springs<stock,[soft,stock,stiff,springs].map(v=>v.toFixed(4)).join(' '))
})

test('every ready-made setting is within the limits and named',()=>{
  for(const [key,p] of Object.entries(presets)){
    const {name,...values}=p
    const s=change(winter,values)
    assert.deepEqual(cleanSetup(s,winter),s,key)
    assert.ok(name.length>3)
  }
  const snow=presets.snow
  assert.equal(setupName(stockSetup(winter)),'Snow tyres · Standard')
  assert.equal(setupName({...stockSetup(winter),tyres:'studded',height:snow.height,spring:snow.spring,damper:snow.damper,bar:snow.bar}),'Studded tyres · Snow')
  assert.equal(setupName({...stockSetup(winter),height:25}),'Snow tyres · Custom')
  assert.ok(sameSetup(stockSetup(winter),cleanSetup({},winter)))
})

test('a replay, its film copy and the saved line of a raised car on studs match the run',()=>{
  const v=car('1300-17',winter,{tyres:'studded',height:35,spring:[80,90],damper:[90,90],bar:[60,80]})
  const tape=new RallyTape()
  while(!v.finished&&v.elapsed<500)tape.advance(v,driverInput(v))
  assert.ok(v.finished)
  const end=new TapeReader(tape).atTick(tape.tick)
  assert.ok(Math.abs(end.s-v.s)<.001&&Math.abs(end.offset-v.offset)<.001)
  assert.deepEqual([end.tyreSet,end.spec.rideLift,end.time],['studded',.035,v.time])
  // Jumping back and forth lands on the same car.
  const reader=new TapeReader(tape),late=reader.atTick(30000).offset
  reader.atTick(4000)
  assert.equal(reader.atTick(30000).offset,late)
  const line=unpackLine(JSON.parse(JSON.stringify(packLine(tape))),winter,v)
  assert.ok(line&&Math.abs(line.delta(winter.length*.5,line.points.find(p=>p.s>=winter.length*.5).time))<.1)
  // The ghost of a raised car stands as high as the car did.
  assert.ok(line.pose(v.time*.5).heave>.02)
})

test('older records without a setup still count, and a new best keeps the one it used',()=>{
  const key=recordKey(winter),records={[key]:{time:400,splits:[180,320]}}
  const slow=classify({track:winter,time:410,splits:[181,322],spec:{}},records,false,[],7)
  assert.equal(slow.best,false)
  assert.deepEqual(records[key],{time:400,splits:[180,320]})
  const setup=change(winter,{tyres:'studded',height:20})
  const quick=classify({track:winter,time:390,splits:[170,310],spec:fitSetup(spec('1300-17'),setup,winter)},records,false,[],7)
  assert.ok(quick.best&&quick.previous.time===400)
  assert.deepEqual(records[key].setup,setup)
  assert.deepEqual(cleanSetup(JSON.parse(JSON.stringify(records[key].setup)),winter),setup)
  // The usual setup needs no entry, so the save looks as it did before.
  classify({track:winter,time:380,splits:[165,300],spec:spec('1300-17')},records,false,[],7)
  assert.equal('setup' in records[key],false)
})

test('one step takes no more than its share of the frame with any setup',()=>{
  const v=car('1304-r',winter,{tyres:'studded',height:45,spring:[160,160],damper:[160,160],bar:[200,200]})
  for(let i=0;i<120*20;i++)v.advance(driverInput(v),settings,stepSize)
  assert.ok(v.s>60&&Math.abs(v.offset)<2.4&&Number.isFinite(v.ride.height))
})
