import {defineConfig} from 'vite'

// Include the exact game asset total before the browser queues the first request.
export default defineConfig({
  plugins:[{
    name:'game-asset-total',
    apply:'build',
    transformIndexHtml(html,{bundle}){
      const bytes=Object.values(bundle).reduce((sum,item)=>
        item.type==='asset' && /\.(glb|bin)$/.test(item.fileName)?sum+item.source.byteLength:sum,0)
      return [{tag:'meta',attrs:{name:'game-asset-bytes',content:String(bytes)},injectTo:'head'}]
    }
  }]
})
