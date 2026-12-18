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

export function ending(scene,renderer,camera,sky,model,result){
  const craft=rescueCraft(model)
  const shot=camera.clone()
  shot.fov=56
  shot.position.set(0,17,12)
  const layer=document.createElement('div')
  layer.id='ending'
  layer.innerHTML='<p></p><section hidden><div class="logo"></div><h2>All 10 waves survived</h2><dl></dl><button>Play again · Space</button></section>'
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
  let t=0,pulse=0,phase=-1
  function update(dt){
    t+=Math.min(dt,.1)
    if(t<8.6){
      const clear=T.MathUtils.smoothstep(t,0,3.5)
      scene.fog.density=density*(1-clear)
      sky.material.uniforms.night.value=night*(1-.7*clear)
      craft.fly(t)
      shot.aspect=camera.aspect
      shot.updateProjectionMatrix()
      shot.lookAt(craft.rig.position.x*.88,craft.rig.position.y-2,craft.rig.position.z)
      sky.position.copy(shot.position)
      if(t>1.3 && t>=pulse){
        rotorBeat((t-1.3)/7.3,(t-5)*.13)
        pulse=t+.08
      }
      renderer.render(scene,shot)
      return
    }
    const stage=t<9.7?0:t<12.6?1:t<15.8?2:3
    if(stage!==phase){
      phase=stage
      layer.style.background='#000'
      if(stage===1 || stage===2){
        brushText(line,stage===1?'You survived the forest.':'But you never escaped.')
        line.animate([{opacity:0},{opacity:1,offset:.24},{opacity:1,offset:.8},{opacity:0}],{duration:2700,fill:'forwards'})
      }
      if(stage===3){
        line.hidden=true
        summary.hidden=false
        summary.animate([{opacity:0},{opacity:1}],700)
      }
    }
    if(t>9.15 && t>=pulse && stage<3){
      lastHeartbeat()
      pulse=t+1.13
    }
  }
  function close(){
    scene.remove(craft.rig)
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
