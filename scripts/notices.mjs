import {readFile} from 'node:fs/promises'

// Keep the game license, asset attribution, and third-party notices with
// both downloadable and hosted builds, including forks on other domains.
export async function notices(){
  const packages=['three','@fontsource/barlow','@fontsource/barlow-condensed','@fontsource/archivo-black','mediabunny']
  const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8')
  const guide=(await read('ASSETS.md'))
    .replace('[MIT license](LICENSE)','MIT license above')
    .replaceAll('](public/','](')
  const parts=[await read('LICENSE'),guide]
  for(const name of packages){
    parts.push(name+'\n'+await read('node_modules/'+name+'/LICENSE'))
  }
  parts.push('Basis Universal transcoder, Copyright Binomial LLC\n'+await read('licenses/Apache-2.0.txt'))
  return parts.join('\n\n')
}
