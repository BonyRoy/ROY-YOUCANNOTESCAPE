import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'

export function vectorModel(asset,scene,overlay){
  const {scene:model,animations}=asset
  model.traverse(o=>{if(o.isMesh) o.frustumCulled=false})
  const held=new T.Group()
  const pivot=new T.Group()
  pivot.scale.setScalar(.01)
  pivot.rotation.y=Math.PI
  model.position.set(12.13,-138.38,-5.77)
  pivot.add(model)
  held.add(pivot)
  overlay.add(held)
  const mixer=new T.AnimationMixer(model)
  const actions={}
  for(const source of animations){
    const clip=source.clone()
    const start=Math.min(...clip.tracks.map(t=>t.times[0]))
    for(const track of clip.tracks) track.shift(-start)
    clip.resetDuration()
    const action=mixer.clipAction(clip)
    action.setLoop(T.LoopOnce,1)
    action.clampWhenFinished=true
    actions[source.name]=action
  }
  let current=null
  function play(name,duration){
    mixer.stopAllAction()
    current=actions[name].reset().setDuration(duration).play()
    mixer.update(0)
  }
  function update(dt){
    if(!current) return
    mixer.update(dt)
    if(!current.isRunning()) current=null
  }
  const pickup=new T.Group()
  const display=clone(pivot)
  display.rotation.y=Math.PI/2
  display.scale.setScalar(.015)
  display.traverse(o=>{if(o.isMesh && o.material.name!=='Vector_D')o.visible=false})
  const marker=new T.Mesh(new T.OctahedronGeometry(.14),new T.MeshBasicMaterial({color:0xff922d}))
  marker.position.y=.56
  pickup.add(display,marker)
  pickup.position.set(8,2.61,-32)
  scene.add(pickup)
  const light=new T.PointLight(0xffac45,0,1)
  const flare=new T.Mesh(new T.OctahedronGeometry(.044),new T.MeshBasicMaterial({color:0xffdc87}))
  flare.position.set(0,.033,-.38)
  light.position.copy(flare.position)
  held.add(light,flare)
  function draw(view,kick,sway,bounce){
    held.position.set(Math.min(.132,view.aspect*.13)+.014*sway,-.187+.01*bounce,-.44+.012*kick)
    held.rotation.set(.085+.045*kick,.14,-.04*sway)
    flare.visible=kick>.5
    light.intensity=flare.visible?1.1:0
  }
  return {held,pickup,play,draw,update}
}
