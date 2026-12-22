import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {brushText} from './wave.js'
import * as T from 'three'
import {rotorBeat,lastHeartbeat} from './sound.js'

export function rescueCraft(model){
  const rig=new T.Group()
  rig.add(model)
  model.scale.setScalar(1.85)
  const main=model.getObjectByName('Main_rotor_control')
  const tail=model.getObjectByName('Tail_rotor_control')
  const lamp=new T.SpotLight(0xfff4cf,4200,80,.23,.65)
  lamp.position.set(0,-1.7,4.3)
  const lens=new T.Mesh(new T.SphereGeometry(.38),new T.MeshBasicMaterial({color:0xfff9db}))
  lens.position.copy(lamp.position)
  const beam=new T.Mesh(new T.ConeGeometry(7,34,32,1,true),new T.MeshBasicMaterial({
    color:0xffedbc,transparent:true,opacity:.16,blending:T.AdditiveBlending,
    side:T.DoubleSide,depthWrite:false
  }))
  const beacon=new T.Mesh(new T.SphereGeometry(.18),new T.MeshBasicMaterial({color:0xff2312}))
  beacon.position.set(0,3.86,-17)
  rig.add(lamp,lamp.target,lens,beam,beacon)
  const down=new T.Vector3(0,-1,0)
  function fly(t){
    const f=T.MathUtils.smoothstep(t,0,9)
    rig.position.set(-28+32*f,36-11*f+.28*Math.sin(t*2),-90+11.6*t)
    rig.rotation.set(.05-.14*f,.44+.16*f,-.09*Math.sin(t))
    main.rotation.z=t*25
    tail.rotation.x=t*57
    beacon.visible=t%1.1<.19
    const dir=new T.Vector3(-.55+.32*Math.sin(t*1.5),-1,.6).normalize()
    lamp.target.position.copy(lamp.position).add(dir)
    beam.position.copy(lamp.position).addScaledVector(dir,17)
    beam.quaternion.setFromUnitVectors(down,dir)
  }
  return {rig,fly}
}

export function ending(scene,renderer,camera,sky,model,result,mutant,height){
  const craft=rescueCraft(model)
  const shot=camera.clone()
  shot.fov=56
  shot.position.set(0,17,12)
  const layer=document.createElement('div')
  layer.id='ending'
  layer.innerHTML='<p><span></span><strong></strong></p><section hidden><div class="logo"></div><h2>All 5 waves survived</h2><dl></dl><button>Play again · Space</button></section>'
  const line=layer.querySelector('p'),summary=layer.querySelector('section')
  layer.querySelector('.logo').append(document.querySelector('h1 svg').cloneNode(true))
  const list=layer.querySelector('dl')
  for(const [name,value] of Object.entries(result)){
    const item=document.createElement('div')
    item.innerHTML='<dt>'+name+'</dt><dd>'+value.toLocaleString()+'</dd>'
    list.append(item)
  }
  document.body.classList.add('cinematic')
  document.body.append(layer)
  scene.add(craft.rig)
  const density=scene.fog.density
  const night=sky.material.uniforms.night.value
  const reveal=new T.Group()
  const monster=clone(mutant.scene)
  monster.scale.setScalar(2.5)
  const idle=new T.AnimationMixer(monster)
  idle.clipAction(mutant.animations[0]).play()
  const rim=new T.PointLight(0xff2917,0,8)
  rim.position.set(-1.8,3.4,-1)
  const key=new T.PointLight(0xff7249,0,6)
  key.position.set(1.4,3.1,2.8)
  reveal.add(monster,rim,key)
  reveal.position.set(0,height(0,0),0)
  reveal.visible=false
  scene.add(reveal)
  const ease=T.MathUtils.smoothstep
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let t=0,pulse=0,phase=-1,beatAt=0
  const thump=age=>ease(age,0,.055)*(1-ease(age,.055,.32))
  function update(dt){
    const step=Math.min(dt,.1)
    t+=step
    if(phase===3)return
    const stage=t<5.5?0:t<8.6?1:t<13.6?2:3
    if(stage!==phase){
      phase=stage
      layer.dataset.stage=String(stage)
      line.hidden=stage===0 || stage===3
      if(stage===1)brushText(line.firstElementChild,'You survived the forest.')
      if(stage===2){
        craft.rig.visible=false
        reveal.visible=true
        brushText(line.firstElementChild,'But you never')
        brushText(line.querySelector('strong'),'escaped.')
        pulse=t
      }
      if(stage===3){
        reveal.visible=false
        summary.hidden=false
        summary.animate([{opacity:0},{opacity:1}],700)
        return
      }
    }
    shot.aspect=camera.aspect
    if(stage<2){
      const clear=ease(t,0,3.5)
      scene.fog.density=density*(1-clear)
      sky.material.uniforms.night.value=night*(1-.7*clear)
      craft.fly(t)
      shot.lookAt(craft.rig.position.x*.88,craft.rig.position.y-2,craft.rig.position.z)
      if(t>1.3 && t>=pulse){
        rotorBeat((t-1.3)/7.3,(t-5)*.13)
        pulse=t+.08
      }
      line.style.opacity=ease(t,5.5,6.2)*(1-ease(t,7.9,8.55))
      layer.style.backgroundColor='rgba(0,0,0,'+ease(t,8,8.6)+')'
    }else{
      const u=t-8.6
      const push=reduced?.72:ease(u,0,4.5)
      const flash=ease(u,1.6,2.05)
      idle.update(step)
      sky.material.uniforms.night.value=1
      scene.fog.density=.24-.16*ease(u,.3,2.9)
      const ground=reveal.position.y
      shot.position.set(.45*(1-push),ground+1.55+.66*push,8.4-4.9*push)
      shot.lookAt(0,ground+2.04+.33*push,0)
      rim.intensity=65*ease(u,0,1.2)
      key.intensity=flash*17
      layer.style.backgroundColor='rgba(0,0,0,'+Math.max(1-ease(u,0,.7),ease(u,4.25,5))+')'
      line.style.opacity=ease(u,.6,1.35)*(1-ease(u,4.25,4.95))
      line.lastElementChild.style.opacity=flash
      if(t>=pulse){
        beatAt=t
        lastHeartbeat()
        pulse=t+(u<1.5?1:.78)
      }
      // Match the two impacts in lastHeartbeat, leaving the captions untinted.
      const age=t-beatAt
      const beat=reduced?0:thump(age)+.68*thump(age-.23)
      const strength=(.36+.14*flash+.38*beat)*ease(u,0,.7)*(1-ease(u,4.25,5))
      layer.style.setProperty('--injury',strength.toFixed(3))
    }
    shot.updateProjectionMatrix()
    sky.position.copy(shot.position)
    renderer.render(scene,shot)
  }
  function close(){
    scene.remove(craft.rig,reveal)
    idle.stopAllAction()
    monster.traverse(o=>o.skeleton?.dispose())
    scene.fog.density=density
    sky.material.uniforms.night.value=night
    layer.remove()
    document.body.classList.remove('cinematic')
    craft.rig.traverse(o=>{
      if(o.isMesh && o.parent===craft.rig){
        o.geometry.dispose()
        o.material.dispose()
      }
    })
  }
  return {update,close,button:layer.querySelector('button'),get ready(){return phase===3}}
}
