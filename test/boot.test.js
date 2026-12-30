import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {failureInfo,graphicsContext,restartTarget} from '../src/boot.js'
import {assetBytes,assetURL,decodeBytes} from '../src/assetBytes.js'
import {lightingMap} from '../src/lightingMap.js'
import {home,errorScreen} from '../src/menus.js'
import {checkPackedCode} from '../scripts/embedded.mjs'
import {masonry} from '../src/world/masonry.js'

test('public files stay inside the hosted game at the root and on renamed project paths',()=>{
  const path='/ground/tarmac.webp'
  assert.equal(assetURL(path),path)
  for(const dir of ['/','/1300Rally/','/fork/preview/']){
    const entry='https://example.org'+dir
    for(const page of [entry,entry+'index.html?light=1']){
      assert.equal(new URL(assetURL(path,'./'),page).href,entry+'ground/tarmac.webp')
      assert.equal(new URL(assetURL(path,dir),page).href,entry+'ground/tarmac.webp')
    }
  }
  for(const file of [undefined,'data:application/octet-stream;base64,QQ==','blob:abc','./photo.webp','//example.org/file']){
    assert.equal(assetURL(file,'./'),file)
  }
})

test('portable files bypass the request stack, including the universal base64 fallback',async t=>{
  t.mock.method(globalThis,'fetch',()=>{throw Error('offline')})
  const bytes=await readFile('public/topography/stand.bin')
  const base64=bytes.toString('base64')
  const embedded='data:application/octet-stream;base64,'+base64
  assert.ok(Buffer.from(await assetBytes(embedded,'Test')).equals(bytes))
  assert.ok(Buffer.from(decodeBytes(base64,null)).equals(bytes))
  assert.equal(fetch.mock.callCount(),0)
  await assert.rejects(assetBytes('data:abc','Missing data'),/Missing data/)
  await assert.rejects(assetBytes('/missing','Missing road'),/Missing road/)
  assert.equal(fetch.mock.callCount(),1)
})

test('the offline and web lighting paths preserve the original linear half-float texels',async t=>{
  const bytes=await readFile('public/env/autumn.hdr')
  const source=new HDRLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  t.mock.method(globalThis,'fetch',async()=>new Response(bytes))
  for(const path of ['/env/autumn.hdr','data:application/octet-stream;base64,'+bytes.toString('base64')]){
    const map=await lightingMap(path)
    assert.equal(map.flipY,true)
    assert.equal(map.colorSpace,'srgb-linear')
    assert.equal(map.type,source.type)
    assert.equal(map.image.width,source.width)
    assert.deepEqual(map.image.data,source.data)
    map.dispose()
  }
  assert.equal(fetch.mock.callCount(),1)
})

test('the light context negotiates a reduced buffer on the same canvas',()=>{
  const gl={isContextLost:()=>false}, calls=[]
  const canvas={getContext:(kind,attributes)=>{
    assert.equal(kind,'webgl2')
    calls.push(attributes)
    if(attributes.antialias)return null
    return gl
  }}
  assert.equal(graphicsContext(canvas),gl)
  assert.deepEqual(calls.map(c=>c.antialias),[true,false])
  assert.equal(graphicsContext(canvas,true),gl)
  assert.deepEqual(calls.map(c=>c.antialias),[true,false,false])
  assert.throws(()=>graphicsContext({getContext:()=>null}),{phase:'webgl'})
  assert.throws(()=>graphicsContext({getContext:()=>({isContextLost:()=>true})}),{phase:'lost'})
})

test('startup reports the actual step and keeps raw paths and error markup out of the menu',()=>{
  const issue=failureInfo(Error('Missing woodland scans file:///Users/A/filename'),'stage',true)
  assert.match(issue.code,/Offline · stage \/ file/)
  assert.doesNotMatch(issue.detail,/Users/)
  const menu=errorScreen(issue,false)
  assert.doesNotMatch(menu,/WebGL|Users/)
  assert.match(menu,/Start light mode/)
  assert.match(failureInfo(Error('Lighting map could not be loaded'),'car').code,/lighting/)
  assert.equal(failureInfo(Error('Car paint'),'car').title,'Car failed to load')
  assert.match(failureInfo({phase:'lost'},'lost').title,/interrupted/)
  assert.match(failureInfo({phase:'webgl'},'render').title,/WebGL/)
  assert.doesNotMatch(errorScreen(failureInfo(Error('<img>'),'car'),false),/<img>/)
})

test('light mode can be entered and left on file and web URLs without changing saved preferences',()=>{
  for(const origin of ['file:///game/1300Rally.html','http://127.0.0.1:8080/']){
    const normal=origin+'?other=1#offline'
    const light=restartTarget(normal,true)
    assert.match(light,/other=1&light=1#offline$/)
    assert.equal(restartTarget(light,false),normal)
  }
  assert.doesNotMatch(home(null),/Restore standard/)
  assert.match(home(null,true),/Restore standard/)
})

test('the offline build refuses unresolved surface prefixes, including dynamic paths',()=>{
  const files=['ground/old_stone_wall_diff.webp']
  for(const src of ["t('/ground/'+key+'_diff.webp')",'load("/ground/wall.webp")','`./ground/${key}.webp`']){
    assert.throws(()=>checkPackedCode(src,files),/Unpacked path in ground/)
  }
  checkPackedCode('load(__rallyAsset(56))',files)
  checkPackedCode('a?"audio/":"video/"',['audio/garage.wav','video/test.mp4'])
  assert.throws(()=>checkPackedCode('file("/audio/"+key)',['audio/garage.wav']),/Unpacked path in audio/)
  const texture=url=>({url})
  for(const name of ['old_stone_wall','marble_cliff_06','concrete_layers']){
    const mat=masonry({texture},name)
    assert.equal(mat.map.url,'/ground/'+name+'_diff.ktx2')
    mat.dispose()
  }
})
