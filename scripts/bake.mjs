import * as T from 'three'
import {Octree} from 'three/addons/math/Octree.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import fs from 'node:fs'
// Geometry only. Skip decoding the embedded textures.
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const {scene:forest}=await new GLTFLoader().parseAsync(fs.readFileSync('3d modals/pine_forest_at_sunset.glb').buffer,'')
const world = new Octree()
world.maxLevel=7
world.trianglesPerLeaf=100
// Keep only solid geometry within reach of the player.
function addSolid(mesh){
  const {attributes:{position},index} = mesh.geometry
  const points = Array.from({length:position.count},(_,i)=>
    new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld))
  const at = i=>points[index ? index.getX(i) : i]
  for(let i=0;i<(index?.count ?? position.count);i+=3){
    const a=at(i), b=at(i+1), c=at(i+2)
    if(Math.min(a.y,b.y,c.y)<4 && Math.max(a.y,b.y,c.y)>-.5)
      world.addTriangle(new T.Triangle(a,b,c))
  }
}


forest.updateMatrixWorld(true)
forest.traverse(o=>{
  if(o.isMesh && /^(FS_branches|rock|material)/.test(o.material.name)) addSolid(o)
})
// Unique triangle coordinates followed by a depth-first tree with triangle IDs.
const triangles=world.triangles.slice()
triangles.forEach((t,i)=>t.id=i)
world.build()
const data=[triangles.length]
for(const t of triangles) data.push(...t.a.toArray(),...t.b.toArray(),...t.c.toArray())
function write(node){
  data.push(...node.box.min.toArray(),...node.box.max.toArray(),node.subTrees.length,node.triangles.length)
  for(const t of node.triangles) data.push(t.id)
  node.subTrees.forEach(write)
}
write(world)
fs.writeFileSync('src/forest.bin',new Float32Array(data))
console.log(triangles.length,data.length*4)
