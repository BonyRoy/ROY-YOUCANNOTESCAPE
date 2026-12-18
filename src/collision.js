import * as T from 'three'
import {Octree} from 'three/addons/math/Octree.js'

// Rebuild forest.bin with node scripts/bake.mjs if the forest changes.
export function loadTree(buffer){
  const data=new Float32Array(buffer)
  const cache=new Array(data[0])
  let cursor=1+9*cache.length
  const vector=i=>new T.Vector3().fromArray(data,i)
  function triangle(id){
    const i=1+9*id
    return cache[id]??=new T.Triangle(vector(i),vector(i+3),vector(i+6))
  }
  function read(){
    const node=new Octree(new T.Box3(vector(cursor),vector(cursor+3)))
    const children=data[cursor+6], count=data[cursor+7]
    cursor+=8
    if(count){
      const start=cursor
      cursor+=count
      // Only allocate triangles in regions reached by collision queries.
      Object.defineProperty(node,'triangles',{configurable:true,get(){
        const value=Array.from(data.subarray(start,start+count),triangle)
        Object.defineProperty(node,'triangles',{value})
        return value
      }})
    }
    for(let i=0;i<children;i++) node.subTrees.push(read())
    return node
  }
  return read()
}
