import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {aaModes,samplingPlan,samplingSupport} from '../src/graphics.js'
import {DirectPass,FogLens,Optics} from '../src/optics.js'
import {FrameHistory} from '../src/temporal.js'
import {settingValue,settingsRows} from '../src/menus.js'

const support={hdr:true,canvas:4,counts:[2,4]}
const plan=(choice,quality='high')=>samplingPlan(support,quality,choice)

test('only offer sample counts supported by both colour and depth attachments',()=>{
  const gl={RENDERBUFFER:1,SAMPLES:2,RGBA16F:3,RGBA8:4,DEPTH_COMPONENT24:5,
    getInternalformatParameter(target,format,query){
      assert.equal(target,this.RENDERBUFFER)
      assert.equal(query,this.SAMPLES)
      return new Int32Array(format===3?[8,4,2]:format===4?[4]:[8,2])
    },
    getParameter(query){assert.equal(query,this.SAMPLES);return 4}}
  const hdr=samplingSupport(gl,true)
  assert.deepEqual(hdr.counts,[2])
  const fallback=samplingPlan(hdr,'high','msaa4')
  assert.deepEqual(fallback.choices,['auto','msaa2','taa','off'])
  assert.equal(fallback.mode,'msaa2')
  const limited=samplingSupport(gl,false)
  assert.deepEqual(limited.counts,[])
  assert.deepEqual(samplingPlan(limited,'auto','msaa4').choices,['auto','off'])
  assert.equal(samplingPlan(limited,'auto','taa').mode,'auto')
  assert.equal(samplingPlan({...support,counts:[4]},'high','auto').samples,4)
  assert.equal(plan('unknown').mode,'auto')
})

test('settings offer explicit MSAA at every quality and TAA on the HDR driving path',()=>{
  assert.deepEqual(settingsRows.find(([key])=>key==='antialias')[2],aaModes)
  assert.deepEqual(aaModes.map(settingValue),['auto','MSAA 2×','MSAA 4×','TAA','off'])
  for(const quality of ['low','medium','auto','high']){
    const options=plan('auto',quality).choices
    assert.equal(options.includes('taa'),quality==='auto'||quality==='high')
    for(const n of [2,4]){
      const aa=plan('msaa'+n,quality)
      assert.ok(options.includes(aa.mode))
      assert.equal(aa.samples,n)
      assert.equal(aa.cabin,n)
      assert.equal(aa.temporal,false)
      assert.equal(aa.direct,n===support.canvas?null:n)
    }
    assert.equal(plan('off',quality).samples,0)
    assert.equal(plan('off',quality).temporal,false)
  }
})

test('MSAA retains moving camera transforms for the shutter without jitter or colour history',()=>{
  const camera=new T.PerspectiveCamera(54,16/9,.13,2500)
  camera.setViewOffset(1600,900,20,7,1280,720)
  const matrix=camera.projectionMatrix.clone()
  const h=new FrameHistory(),u=h.uniforms
  const begin=()=>h.start(camera,0,1280,720,null,false,960,540)
  const finish=()=>h.complete(camera,0,null)
  begin();finish();begin()
  assert.ok(u.activeHistory.value)
  assert.notDeepEqual(camera.projectionMatrix,matrix)
  finish()
  h.reset(false)
  assert.equal(u.history.value,null)
  assert.equal(h.before.width,1)
  assert.equal(h.after.width,1)
  for(let i=0;i<5;i++){
    camera.position.x+=.1
    begin()
    assert.equal(u.activeHistory.value,i!==0)
    assert.deepEqual(camera.projectionMatrix,matrix)
    assert.equal(u.shutterJitter.value.lengthSq(),0)
    if(i)assert.ok(Math.abs(u.worldPrevious.value.elements[12]-matrix.elements[12])>0)
    finish()
  }
  h.reset(true)
  begin()
  assert.equal(u.activeHistory.value,false)
  assert.equal(h.after.width,1280)
  finish()
  h.dispose()
})

function renderer(){
  return {
    domElement:{width:1280,height:720},draws:[],
    getDrawingBufferSize:v=>v.set(1280,720),
    setRenderTarget(target){this.target=target},
    render(scene){this.draws.push([scene,this.target])},
    getPixelRatio:()=>1,setScissor(){},setScissorTest(){},
    clear(){},clearDepth(){},setClearColor(){}
  }
}

test('fixed MSAA survives adaptive resolution and shares storage with a matching cockpit',()=>{
  const r=renderer(),camera=new T.PerspectiveCamera(),scene=new T.Scene(),sun=new T.DirectionalLight()
  const optics=new Optics(plan('auto'))
  const draw=level=>{
    r.draws=[]
    optics.draw(r,scene,camera,sun,{}, {mode:0,level,band:[.12,.93]})
    return r.draws.some(([s])=>s===optics.accumulate)
  }
  assert.ok(draw(0))
  assert.equal(optics.sceneBuffer.samples,2)
  assert.ok(draw(1))
  assert.equal(optics.sceneBuffer.samples,0)
  optics.configure(plan('msaa4'))
  for(const level of [0,1,2,4,0]){
    assert.equal(draw(level),false)
    assert.equal(optics.sceneBuffer.samples,4)
    assert.equal(optics.resolved,optics.lit)
    assert.equal(optics.uniforms.radiance.value,optics.resolved.texture)
    assert.equal(optics.sceneBuffer.scissorTest,true)
    optics.drawInterior(r,scene,camera)
    const cabin=r.draws.at(-3)[1]
    assert.equal(cabin.samples,4)
    assert.equal(cabin.width,1280)
    assert.equal(cabin.scissorTest,false)
    assert.equal(cabin===optics.sceneBuffer,level<2)
    assert.equal(r.target,null)
  }
  optics.configure(plan('taa'))
  assert.ok(draw(0))
  assert.equal(optics.sceneBuffer.samples,0)
  assert.equal(optics.resolved,optics.frames.before)
  assert.equal(optics.frames.uniforms.activeHistory.value,false)
  assert.ok(draw(0))
  assert.equal(optics.frames.uniforms.activeHistory.value,true)
  optics.drawInterior(r,scene,camera)
  optics.release()
  for(const target of [optics.sceneBuffer,optics.interiorBuffer,optics.lit,optics.shading,
    optics.frames.before,optics.frames.after]){
    assert.equal(target.width,1)
    assert.equal(target.height,1)
  }
  assert.ok(draw(0))
  assert.equal(optics.frames.uniforms.activeHistory.value,false)
  optics.configure(plan('off'))
  assert.equal(draw(0),false)
  assert.equal(optics.sceneBuffer.samples,0)
})

test('simple and fog views can change sample count without replacing the browser context',()=>{
  const r=renderer(),scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const simple=new DirectPass(true)
  const fog=new FogLens({extensions:{has:()=>true}})
  const sun=new T.DirectionalLight()
  for(const choice of ['msaa2','off','msaa4','auto']){
    const aa=plan(choice,'low')
    simple.configure(aa.direct)
    simple.draw(r,scene,camera)
    if(aa.direct!==null)assert.equal(simple.overlay.value,false)
    r.draws=[]
    simple.draw(r,scene,camera,true)
    if(aa.direct!==null)assert.equal(simple.overlay.value,true)
    assert.equal(r.draws[0][1]?.samples??null,aa.direct)
    assert.equal(r.draws.length,aa.direct===null?1:2)
    const samples=choice==='auto'?0:aa.samples
    fog.draw(r,scene,camera,sun,{},null,2,null,null,samples)
    assert.equal(fog.sceneBuffer.samples,samples)
    assert.equal(r.target,null)
  }
  assert.equal(simple.buffer.width,1)
  fog.dispose()
})

test('garage comparison views keep the same HDR resolve even at the native sample count',()=>{
  const r=renderer(),camera=new T.OrthographicCamera(),scene=new T.Scene()
  const direct=new DirectPass(true),optics=new Optics(plan('off'))
  for(const mode of ['off','msaa2','msaa4']){
    const aa=plan(mode)
    optics.configure(aa)
    direct.configure(aa.direct)
    optics.sceneBuffer.scissorTest=true
    direct.draw(r,scene,camera,false,optics.prepareStudioBuffer())
    assert.equal(r.draws.at(-2)[1],optics.sceneBuffer)
    assert.equal(optics.sceneBuffer.scissorTest,false)
    assert.equal(optics.sceneBuffer.samples,aa.samples)
    assert.equal(direct.image.value,optics.sceneBuffer.texture)
    assert.equal(direct.buffer,undefined)
    assert.equal(r.target,null)
  }
})
