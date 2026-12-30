import {parts} from './parts.js'

// What the co-driver notices about the car. Each entry is a name, its lines,
// how it shows, and how soon it has to be said: 3 before the next corner if at
// all possible, 1 when there is nothing better to say. Limits are the same as
// for the warnings on the screen, so both speak of the same fault.
const any=(c,test)=>c.corners.some(test)
const flat=i=>['flat'+i,['flat'+i+'a','flat'+i+'b'],c=>c.corners[i].air<.49,3]
const lost=(c,part)=>c.missing&part
// The 1100 carries its engine behind the seats and the luggage in the nose.
const front=v=>v.spec.rearEngine?['bootOpen','bootOpen']:['bonnetLoose','bonnetOpen']
const back=v=>v.spec.rearEngine||v.spec.engineAt?'bonnetOpen':v.spec.pickup?'tailgateOpen':v.spec.estate?'hatchOpen':'bootOpen'
export const faults=[
  flat(0),flat(1),flat(2),flat(3),
  ['brakeLine',['brakeLine1','brakeLine2'],c=>any(c,w=>w.hose>.84),3],
  ['intake',['intake1','intake2'],c=>c.intakeWater>.2,3],
  ['pressure',['oilLow1'],c=>c.pressure<.56,3],
  ['noPressure',['oilLow2'],c=>c.pressure<.2,3],
  ['hot',['hot1','hot2'],(c,v,known)=>c.temperature>(known?104:110),3],
  ['sump',['oilLeak1','oilLeak2'],c=>c.sump>.12,3],
  ['leak',['leak1','leak2'],c=>any(c,w=>w.puncture>.008&&w.air>=.49),2],
  ['radiator',['coolant1','coolant2'],c=>c.radiator>.115,2],
  ['lamps',['lampsOut'],c=>(c.lamps&3)===3,2],
  ['screen',['glassBroken'],c=>c.screen>.55,2],
  ['bonnetUp',v=>[front(v)[1]],c=>c.lid>.13&&!lost(c,parts.bonnet),2],
  ['bentFront',['bentFront1','bentFront2'],c=>Math.max(Math.abs(c.corners[0].toe),Math.abs(c.corners[2].toe))>.013,2],
  ['bentRear',['bentRear'],c=>Math.max(Math.abs(c.corners[1].toe),Math.abs(c.corners[3].toe))>.013,2],
  ['knock',['knocking'],c=>c.bearings>.3,2],
  ['gearbox',['gearbox'],c=>c.gearbox>.3,2],
  ['damper',['damper'],c=>any(c,w=>w.damper>.5),2],
  ['load',['loadLost'],(c,v)=>v.carrier?.releasedAt!=null||!!v.kegs?.loose.some(k=>k.roof),2],
  ['exhaust',['exhaust1','exhaust2'],c=>!!c.tail?.broken,2],
  ['weak',['weak'],c=>c.power<.8&&c.motor>.2,1],
  ['rim',['rim'],c=>any(c,w=>w.rim>.5),1],
  ['doorLeft',['doorLeft'],c=>!!(c.doors?.[0]?.loose||c.doors?.[1]?.loose),1],
  ['doorRight',['doorRight'],c=>!!(c.doors?.[2]?.loose||c.doors?.[3]?.loose),1],
  ['lampLeft',['lampLeft'],c=>(c.lamps&3)===1,1],
  ['lampRight',['lampRight'],c=>(c.lamps&3)===2,1],
  ['crack',['glassCracked'],c=>c.screen>.12&&c.screen<=.55,1],
  ['bonnet',v=>[front(v)[0]],c=>c.latch>.3&&c.lid<=.13,1],
  ['boot',v=>[back(v)],c=>c.boot>.6&&c.trunk>.05,1],
  ['bumperFront',['bumperFront'],c=>c.frontHang>.07&&!lost(c,parts.front),1],
  ['bumperRear',['bumperRear'],c=>c.backHang>.07&&!lost(c,parts.back),1],
  ['roof',['roofDented'],c=>c.roof>.25,1]
].map(([key,ids,shows,weight])=>({key,ids,shows,weight}))

// A larger fault covers the smaller ones that come with it.
export const covers={noPressure:['pressure'],lamps:['lampLeft','lampRight'],screen:['crack'],bonnetUp:['bonnet'],
  hot:['weak'],sump:['pressure']}
const endings=[['Driveshaft','outDriveshaft'],['Collapsed','outSuspension'],['Engine block','outBlock'],['Transmission','outGearbox'],
  ['Roof','outRoof'],['Engine seized · oil','outOil'],['Engine seized · over','outHeat'],['Engine flooded','outWater'],['Chassis','outBody']]
export const endingLine=failure=>endings.find(([start])=>failure.startsWith(start))?.[1]??null
