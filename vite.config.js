import {defineConfig} from 'vite'
import {createHash} from 'node:crypto'
import {notices} from './scripts/notices.mjs'
import {plainBasisPlugin} from './scripts/plainBasis.mjs'

export default defineConfig({
  base:'./',
  appType:'mpa',
  // Keep the car, cockpit and renderer with their caller across a deploy.
  // A tab opened before the switch must never request a retired JS chunk.
  build:{
    modulePreload:false,
    rollupOptions:{output:{inlineDynamicImports:true,entryFileNames:'rally.js'}}
  },
  plugins:[plainBasisPlugin(),{
    name:'rally-notices',
    apply:'build',
    // The custom domain can impose a browser TTL on .js files. Keep
    // the same path for old tabs but give each new build its own URL.
    transformIndexHtml(html,{bundle}){
      const version=createHash('sha256').update(bundle['rally.js'].code).digest('hex').slice(0,12)
      return html.replace('src="./rally.js"', 'src="./rally.js?v='+version+'"')
    },
    async generateBundle(){
      this.emitFile({type:'asset',fileName:'LICENSES.txt',source:await notices()})
    }
  }]
})
