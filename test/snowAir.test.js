import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {SnowAir} from '../src/world/winter/snowAir.js'

const bytes=c=>[c.r,c.g,c.b].map(v=>Math.round(v*255))
const seen=(air,space)=>bytes(air.getRGB(new T.Color(),space))

test('hills in snowy air end in the tone of the sky behind them',()=>{
  const lens={toneMappingExposure:1.05},air=new SnowAir(0xb9bfcc,lens),plain=new T.Color(0xb9bfcc)
  // Straight to the screen the sky has been through the tone curve: this
  // is what it shows at the horizon. Plain fog would be a violet 185 191 204.
  assert.deepEqual(seen(air,T.SRGBColorSpace),[198,202,208])
  assert.deepEqual(seen(plain,T.SRGBColorSpace),[185,191,204])
  // A frame that is developed later wants the colour as it is.
  assert.deepEqual(seen(air,T.LinearSRGBColorSpace),seen(plain,T.LinearSRGBColorSpace))
  // The sky reads the same object, so its value must not move.
  assert.equal(air.getHex(),0xb9bfcc)
  assert.equal(air.clone().getHex(),0xb9bfcc)
})

test('snowy air follows the exposure of a photograph',()=>{
  const lens={toneMappingExposure:1.05},air=new SnowAir(0xb9bfcc,lens),before=seen(air,T.SRGBColorSpace)
  lens.toneMappingExposure*=2
  const brighter=seen(air,T.SRGBColorSpace)
  assert.ok(brighter.every((v,i)=>v>before[i]+15&&v<=255),brighter.join(' '))
})
