import * as T from 'three'

export function fuelCan(model){
  const can=new T.Group()
  if(model){
    const box=new T.Box3().setFromObject(model)
    const center=box.getCenter(new T.Vector3())
    can.scale.setScalar(.85/(box.max.y-box.min.y))
    model.position.sub(center.setY(box.min.y))
    can.add(model)
    return can
  }
  // Built-in red jerrycan for installations without the optional GLB.
  const red=new T.MeshStandardMaterial({color:0xe23018,roughness:.56})
  const black=new T.MeshStandardMaterial({color:0x222222})
  function part(w,h,d,x,y,material=red){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material)
    mesh.position.set(x,y,0)
    can.add(mesh)
  }
  part(.57,.66,.3,0,.33)
  part(.09,.16,.12,-.19,.74)
  part(.09,.16,.12,.07,.74)
  part(.35,.07,.12,-.06,.82)
  part(.13,.09,.15,.21,.71,black)
  part(.58,.09,.31,0,.41,black)
  return can
}
