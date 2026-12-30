import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {textScale} from '../src/textScale.js'

const sheets=readdirSync('src',{recursive:true}).filter(f=>f.endsWith('.css')).map(f=>['src/'+f,readFileSync('src/'+f,'utf8')])

// A page as the browser reports it: the size of the window in CSS pixels
// and the zoom it wrongly repeats in a font size given in window units.
function page(width,height,repeated=1){
  const set=new Map(),live=new Set()
  return {set,live,
    documentElement:{style:{setProperty:(k,v)=>set.set(k,v),removeProperty:k=>set.delete(k)}},
    body:{append:e=>live.add(e)},
    createElement(){
      const e={style:{},getBoundingClientRect:()=>({width:width/10,height:height/10}),remove:()=>live.delete(e)}
      return e
    },
    defaultView:{getComputedStyle:()=>({fontSize:height/10*repeated+'px'})}}
}

test('text keeps its size when Safari repeats the page zoom in window units',()=>{
  const zoomed=page(2293,857,1.5)
  assert.equal(textScale(zoomed),1.5)
  assert.equal(zoomed.set.get('--vw'),'22.93px')
  assert.equal(zoomed.set.get('--vh'),'8.57px')
  assert.equal(zoomed.live.size,0,'the ruler is gone')
  // Back at 100 %, or in a browser without the fault, the plain units return.
  zoomed.defaultView.getComputedStyle=()=>({fontSize:'85.7px'})
  assert.equal(textScale(zoomed),1)
  assert.equal(zoomed.set.size,0)
  assert.equal(textScale(page(1440,900)),1)
  assert.equal(textScale(page(1440,0)),1,'a hidden window changes nothing')
})

test('no style sheet sets a text size in raw window units',()=>{
  assert.ok(sheets.length>10)
  assert.match(sheets.find(([f])=>f==='src/style.css')[1],/--vw:1vw; --vh:1vh;/)
  for(const [file,css] of sheets){
    for(const [rule] of css.matchAll(/(?:^|[{;\s])(?:font(?:-size)?|--navsize):[^;}]*/g))
      assert.doesNotMatch(rule,/\d(?:vw|vh|vmin|vmax)\b/,file+' '+rule.trim())
    // A variable that serves as a text size has to follow the same rule.
    for(const [,name] of css.matchAll(/font(?:-size)?:[^;}]*var\(--([a-z-]+)/g))
      assert.ok(['vw','vh','display','big','navsize'].includes(name),file+' sizes text with --'+name)
  }
})
