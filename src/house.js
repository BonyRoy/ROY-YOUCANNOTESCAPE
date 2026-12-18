import * as T from 'three'
import {Octree} from 'three/addons/math/Octree.js'

const xCenter=8, zCenter=-32, scale=1.6
const width=16*scale, depth=12*scale
export function onFoundation(x,z){
  return Math.abs(x-xCenter)<=width/2 && Math.abs(z-zCenter)<=depth/2
}

export function placeHouse(scene,forest,world,house){
  // The source includes a separate terrain patch and swinging doors.
  house.scale.set(scale,1.28,scale)
  house.position.set(xCenter,1.72,zCenter-5*scale)
  house.updateMatrixWorld(true)
  const solids=new T.Group()
  const skip=[]
  house.traverse(o=>{
    if(!o.isMesh) return
    if(/^(caixa[12]|pubito|abajur1|terra[23]|porta[1-4])$/.test(o.parent.name)){
      skip.push(o)
      return
    }
    const bounds=new T.Box3().setFromObject(o)
    if(bounds.max.y<1.81 || bounds.min.y>5 || /Vinhas|Cortina/.test(o.material.name)) return
    const proxy=new T.Mesh(o.geometry,o.material)
    proxy.matrixAutoUpdate=false
    proxy.matrix.copy(o.matrixWorld)
    solids.add(proxy)
  })
  skip.forEach(o=>o.removeFromParent())
  const tree=new Octree()
  tree.maxLevel=4
  tree.trianglesPerLeaf=100
  tree.fromGraphNode(solids)
  world.subTrees.push(tree)
  const base=new T.Mesh(new T.BoxGeometry(width,.75,depth),new T.MeshStandardMaterial({color:0x524939}))
  base.position.set(xCenter,1.325,zCenter)
  scene.add(base,house)
  const v=new T.Vector3()
  forest.traverse(o=>{
    if(!o.material?.name.startsWith('grass')) return
    const a=o.geometry.attributes.position
    for(let i=0;i<a.count;i++){
      v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
      if(onFoundation(v.x,v.z)) a.setY(i,a.getY(i)-1)
    }
    a.needsUpdate=true
  })
}
