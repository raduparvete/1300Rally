import {ro} from './ro.js'

// The game thinks in English. Every text on screen passes through tr() on its
// way out, so the words that steer the game never change with the language.
export const languages={en:'English',ro:'Română'}
let current='en'
export const language=()=>current
export function setLanguage(id){
  current=Object.hasOwn(languages,id)?id:'en'
  if(typeof document!=='undefined'&&document.documentElement)document.documentElement.lang=current
  return current
}
// Texts that were asked for and have no Romanian yet. The tests read this.
export const untranslated=new Set()
const fill=(text,values)=>values?text.replace(/\{(\w+)\}/g,(whole,name)=>values[name]??whole):text
export function tr(text,values){
  // A year or another bare figure is the same everywhere.
  if(current==='en'||!text||/^\d+$/.test(text))return fill(text,values)
  if(!Object.hasOwn(ro,text))untranslated.add(text)
  return fill(ro[text]??text,values)
}
// Romanian puts "de" between a number and its noun from 20 on, then again for
// every hundred: 19 viraje, 20 de viraje, 101 viraje, 120 de viraje.
export function counted(n,one,many){
  const noun=tr(n===1?one:many)
  const rest=n%100,far=current==='ro'&&n!==0&&(rest===0||rest>=20)
  return n+(far?' de ':' ')+noun
}
// Figures with decimals. Stage times keep their point, as on a timing sheet.
export const decimal=text=>current==='ro'?String(text).replace('.',','):String(text)
