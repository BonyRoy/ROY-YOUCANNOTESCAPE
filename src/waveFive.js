import {entrance} from './eruption.js'
import * as T from 'three'

export function shotgunModel(asset,scene,overlay){
  const model=asset.scene
  const mixer=new T.AnimationMixer(model)
  const actions={}
  for(const clip of asset.animations){
    const action=mixer.clipAction(clip)
    action.setLoop(T.LoopOnce,1)
    action.clampWhenFinished=true
    actions[clip.name.split('|').pop()]=action
  }
  function play(name,duration){
    mixer.stopAllAction()
    actions[name].reset().setDuration(duration).play()
    mixer.update(0)
  }
  play('Shoot',1)
  model.updateMatrixWorld(true)
  const display=new T.Group()
  // Bake the pickup without the FPS arms or the asset's own crosshair.
  const gunParts=[]
  model.traverse(o=>{
    if(!o.isMesh)return
    o.visible=o.isSkinnedMesh && o.name!=='Object_110'
    o.frustumCulled=false
    if(o.name!=='Object_106' && o.name!=='Object_108')return
    const geo=o.geometry.clone(),v=new T.Vector3()
    for(let i=0;i<geo.attributes.position.count;i++){
      o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld)
      geo.attributes.position.setXYZ(i,v.x,v.y,v.z)
    }
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    display.add(new T.Mesh(geo,o.material))
    gunParts.push(o)
  })
  const pickup=new T.Group()
  const center=new T.Box3().setFromObject(display,true).getCenter(new T.Vector3())
  display.scale.setScalar(.00031)
  display.position.copy(center).multiplyScalar(-.00031)
  pickup.add(display)
  const marker=new T.Mesh(new T.OctahedronGeometry(.15),new T.MeshBasicMaterial({color:0xffb544}))
  marker.position.y=.54
  pickup.add(marker)
  pickup.position.set(8,2.61,-32)
  scene.add(pickup)
  // The weapon skin uses centimetres relative to the glove and sleeve skins.
  const origin=new T.Group()
  for(const part of gunParts){
    part.bindMode=T.DetachedBindMode
    const correction=part.matrixWorld.clone().invert().multiply(new T.Matrix4().makeScale(.01,.01,.01))
    part.updateMatrixWorld=function(force){
      T.SkinnedMesh.prototype.updateMatrixWorld.call(this,force)
      this.bindMatrixInverse.copy(origin.matrixWorld).invert().premultiply(correction)
    }
  }
  const held=new T.Group()
  origin.add(model)
  held.add(origin)
  overlay.add(held)
  held.scale.setScalar(.023)
  held.rotation.y=Math.PI
  origin.position.set(-1,-35,-3)
  const flare=new T.Mesh(new T.OctahedronGeometry(.06),new T.MeshBasicMaterial({color:0xffce67}))
  overlay.add(flare)
  function draw(kick,sway,bounce,loading){
    const tilt=Math.min(1,loading/.5,(2.7-loading)/.45)
    origin.position.set(-1+18*tilt,-35+14*tilt,-3+6*tilt)
    held.position.set(.014*sway,.01*bounce,.025*kick)
    flare.visible=held.visible && kick>.65
    flare.position.set(.08,-.055,-.68)
  }
  return {pickup,held,play,draw,update:dt=>mixer.update(dt)}
}

export function mutant(asset){
  const actor=new T.Group(), body=asset.scene
  actor.add(body)
  body.scale.setScalar(2.5)
  const mixer=new T.AnimationMixer(body)
  mixer.clipAction(asset.animations[0]).play()
  const joints=[]
  body.traverse(o=>{
    if(o.isMesh)o.frustumCulled=false
    const match=o.name.match(/(Left|Right)(UpLeg|Leg|Foot|Arm)_/)
    if(match)joints.push({bone:o,side:match[1]==='Left'?1:-1,part:match[2],base:o.quaternion.clone()})
  })
  let phase=0,attack=0,weight=0
  const previous=new T.Vector3()
  const intro=entrance(actor,body,mixer)
  function spawn(x,y,z,reveal){
    intro.reset(reveal)
    actor.position.set(x,y,z)
    actor.rotation.set(0,0,0)
    previous.copy(actor.position)
    phase=attack=weight=0
    return {boss:true,actor,arms:[],push:new T.Vector3(),strike(){attack=.55},
      mixer:{update(dt){
        const travel=Math.hypot(actor.position.x-previous.x,actor.position.z-previous.z)
        previous.copy(actor.position)
        phase+=travel*2*Math.PI/2.85
        weight=T.MathUtils.damp(weight,travel>.001?1:0,12,dt)
        for(const j of joints)j.bone.quaternion.copy(j.base)
        mixer.update(dt)
        attack=Math.max(0,attack-dt)
        const swing=Math.sin(phase)*weight
        const slam=Math.sin(attack*Math.PI/.55)
        for(const {bone,side,part,base} of joints){
          base.copy(bone.quaternion)
          const stride=swing*side
          const lift=Math.max(0,Math.cos(phase)*side)*weight
          if(part==='UpLeg')bone.rotateX(-.52*stride-.18*lift)
          if(part==='Leg')bone.rotateX(.64*lift)
          if(part==='Foot')bone.rotateX(-.33*lift)
          if(part==='Arm')bone.rotateX(.34*stride-.55*slam)
        }
        body.position.y=.04+.085*Math.abs(swing)
        body.rotation.x=.28*slam+.07*weight
        body.rotation.z=.055*swing
      }}}
  }
  return {spawn,intro}
}
