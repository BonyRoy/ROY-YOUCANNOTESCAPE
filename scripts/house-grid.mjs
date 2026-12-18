import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import fs from 'node:fs'
import {placeHouse} from '../src/house.js'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const {scene:house}=await new GLTFLoader().parseAsync(fs.readFileSync('3d modals/low-poly_furnished_abandoned_house.glb').buffer,'')
const world={subTrees:[]}
placeHouse(new T.Scene(),new T.Group(),world,house)
const triangles=new Set()
function gather(node){
  for(const t of node.triangles) triangles.add(t)
  node.subTrees.forEach(gather)
}
gather(world.subTrees[0])
// Rasterize the full standing body, including low walls under windows.
const grid=new Uint8Array(200*200), box=new T.Box3()
for(const t of triangles){
  box.setFromPoints([t.a,t.b,t.c])
  if(box.max.y<1.96 || box.min.y>3.45) continue
  const x0=Math.floor((box.min.x+12)*5),x1=Math.ceil((box.max.x+12)*5)
  const z0=Math.floor((box.min.z+52)*5),z1=Math.ceil((box.max.z+52)*5)
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    box.min.set(x/5-12.1,1.96,z/5-52.1)
    box.max.set(x/5-11.9,3.45,z/5-51.9)
    if(box.intersectsTriangle(t))grid[z*200+x]=2
  }
}
for(let i=0;i<grid.length;i++)if(grid[i]===2){
  for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){
    if(x*x+z*z<=4) grid[i+x+200*z] ||= 1
  }
}
fs.writeFileSync('src/house-grid.bin',grid)
