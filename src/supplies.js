import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'

export function supplies(scene,camera,world,height,model){
  const template=new T.Group()
  function part(color,w,h,d,y,lit=false){
    const material=lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color})
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material)
    mesh.position.y=y
    template.add(mesh)
  }
  model.updateMatrixWorld(true)
  const box=model.getObjectByName('Cube001_0')
  const pivot=new T.Group()
  pivot.attach(box)
  const bounds=new T.Box3().setFromObject(box)
  box.position.sub(bounds.getCenter(new T.Vector3()))
  pivot.scale.setScalar(.68/bounds.getSize(new T.Vector3()).x)
  pivot.rotation.x=Math.PI/4
  template.add(pivot)
  part(0x70ffac,.34,.09,.09,.82,true)
  part(0x70ffac,.09,.34,.09,.82,true)
  const group=new T.Group()
  scene.add(group)
  const probe=new Capsule()
  probe.radius=.48
  function place(x,z){
    const kit=template.clone()
    kit.position.set(x,height(x,z)+.55,z)
    group.add(kit)
  }
  const special=template.clone()
  special.scale.setScalar(1.4)
  special.position.set(12,height(12,-39)+.7,-39)
  const gold=new T.MeshBasicMaterial({color:0xffcf35})
  for(const marker of special.children.slice(1)) marker.material=gold
  const ring=new T.Mesh(new T.TorusGeometry(.24,.014,8,40),gold)
  ring.position.y=.82
  special.add(ring)
  scene.add(special)
  function reset(saved,available=true){
    special.visible=available
    group.clear()
    if(saved){
      for(const [x,z] of saved) place(x,z)
      return
    }
    const phase=Math.random()*Math.PI*2
    for(let i=0;i<10;i++){
      for(let attempt=0;attempt<100;attempt++){
        const angle=phase+i*2.4+Math.random()*.7
        const distance=i<4?7+Math.random()*23:Math.sqrt(Math.random())*115
        const x=Math.sin(angle)*distance+(i<4?camera.position.x:0)
        const z=Math.cos(angle)*distance+(i<4?camera.position.z:0)
        if(Math.hypot(x,z)>119) continue
        const y=height(x,z)
        probe.start.set(x,y+.48,z)
        probe.end.set(x,y+1.55,z)
        if(world.capsuleIntersect(probe) || group.children.some(k=>k.position.distanceTo(probe.start)<5)) continue
        place(x,z)
        break
      }
    }
  }
  function collect(dt,hp){
    special.rotation.y+=dt
    if(special.visible && hp>0 && hp<100 && special.position.distanceTo(camera.position)<1.8){
      special.visible=false
      return 100
    }
    for(const k of group.children){
      k.rotation.y+=dt*1.25
      if(hp>0 && hp<100 && k.position.distanceTo(camera.position)<1.95){
        group.remove(k)
        return 10
      }
    }
    return false
  }
  return {reset,collect,get available(){return special.visible},positions:()=>group.children.map(k=>[k.position.x,k.position.z])}
}
