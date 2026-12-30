import {tr,decimal} from './language.js'

// Moments are named while the race is run, so they are kept in English:
// "Impact · 43 km/h" on a stage, "#12 · Contact with #5" in a battle.
// Give them their sentence when they are shown.
const sentences=[
  [/^Out on lap (\d+)$/,'Out on lap {a}'],[/^Contact with #(\S+)$/,'Contact with #{a}'],[/^Lap (\d+) complete$/,'Lap {a} complete'],
  [/^Passes #(\S+) for P(\d+)$/,'Passes #{a} for P{b}'],[/^([\d.]+) s airborne$/,'{a} s airborne'],[/^(\d+)° slide$/,'{a}° slide']
]
// Numbers, figures with their unit.
const figure=/^#\S+$|^[\d.]+ ?(km\/h|°|g|s)$/
function part(text){
  if(!text)return ''
  if(figure.test(text))return text[0]==='#'?text:decimal(text)
  for(const [pattern,sentence] of sentences){
    const m=pattern.exec(text)
    if(m)return tr(sentence,{a:sentence.includes('airborne')?decimal(m[1]):m[1],b:m[2]})
  }
  return tr(text)
}
export const momentText=label=>label.split(' · ').map(part).join(' · ')
