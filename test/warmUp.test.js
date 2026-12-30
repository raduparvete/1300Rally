import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {warmUp} from '../src/warmUp.js'

// Stands in for the graphics chip. Every shader and every drawing takes so
// long that the preparation pauses after it. `pause` is called in each pause.
const busy=()=>{const end=performance.now()+9;while(performance.now()<end);}
function slowRenderer(pause=()=>{},compiling=()=>{}){
  const known=new Map(),port=new T.Vector4(0,0,1280,720),calls=[]
  return {calls,port,
    properties:{get(o){if(!known.has(o))known.set(o,{currentProgram:{isReady:()=>true}});return known.get(o)}},
    compile(){
      busy()
      queueMicrotask(compiling)
      return new Set()
    },
    initTexture(){},clear(){},setRenderTarget(){},
    getViewport:v=>v.copy(port),
    setViewport(x,y,w,h){x.isVector4?port.copy(x):port.set(x,y,w,h)},
    render(scene){
      const drawn=[]
      scene.traverse(o=>{if(o.isMesh&&o.layers.mask)drawn.push(o.name)})
      calls.push(drawn)
      busy()
      // Runs as soon as the preparation lets go of the page.
      queueMicrotask(pause)
    }}
}
const mesh=name=>Object.assign(new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()),{name})
const camera=new T.PerspectiveCamera()

for(const linear of [true,false])test(`a car taken away during the preparation is complete (${linear?'buffer':'screen'})`,async()=>{
  const title=new T.Scene(),garage=new T.Scene(),car=new T.Group(),tree=mesh('tree')
  for(let i=0;i<8;i++)car.add(mesh('part '+i))
  tree.layers.set(3)
  title.add(car,tree,...Array.from({length:8},(_,i)=>mesh('bush '+i)))
  const wrong=new Set()
  let looks=0
  const renderer=slowRenderer(()=>{
    // The player has opened the garage in the meantime.
    garage.add(car)
    looks++
    for(const o of [...car.children,tree]){
      if(!o.layers.mask)wrong.add(o.name+' is hidden')
      if(!o.frustumCulled)wrong.add(o.name+' is drawn from everywhere')
    }
    if(renderer.port.width!==1280)wrong.add('the picture is '+renderer.port.width+' wide')
  })
  await warmUp(renderer,[{scene:title,camera}],linear)
  assert.ok(looks>2,'the preparation never paused')
  assert.deepEqual([...wrong],[])
  assert.equal(tree.layers.mask,8)
})

// This left the garage empty for good.
test('a car taken away while the shaders compile is complete',async()=>{
  const title=new T.Scene(),garage=new T.Scene(),car=new T.Group(),tree=mesh('tree'),camera=new T.PerspectiveCamera()
  for(let i=0;i<8;i++)car.add(mesh('part '+i))
  title.add(car,tree)
  let away=false
  const renderer=slowRenderer(()=>{},()=>{if(!away)garage.add(car);away=true})
  await warmUp(renderer,[{scene:title,camera}],true)
  assert.deepEqual(car.children.map(o=>o.layers.mask),Array(8).fill(1))
  assert.deepEqual(renderer.calls,[['tree']])
  // Back on the title screen, the car has its turn after all.
  title.add(car)
  await warmUp(renderer,[{scene:title,camera}],true)
  assert.deepEqual(renderer.calls.flat().sort(),['part 0','part 1','part 2','part 3','part 4','part 5','part 6','part 7','tree'])
})

test('the preparation draws every object once, a few at a time',async()=>{
  const renderer=slowRenderer(),scene=new T.Scene()
  for(let i=0;i<12;i++)scene.add(mesh('part '+i))
  await warmUp(renderer,[{scene,camera}],true)
  assert.deepEqual(renderer.calls.flat().sort(),scene.children.map(o=>o.name).sort())
  assert.ok(renderer.calls.every(drawn=>drawn.length<12))
})

test('a layer that changes during a pause keeps its change',async()=>{
  const scene=new T.Scene(),wall=mesh('wall')
  for(let i=0;i<8;i++)scene.add(mesh('part '+i))
  scene.add(wall)
  await warmUp(slowRenderer(()=>wall.layers.enable(4)),[{scene,camera}],true)
  assert.equal(wall.layers.mask,1|1<<4)
})
