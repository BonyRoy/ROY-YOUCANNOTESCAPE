import * as T from 'three'
import {startGenerator,enginePulse} from './sound.js'

function exhaust(){
  const group=new T.Group()
  const pixels=new Uint8Array(64*64*4)
  for(let i=0;i<4096;i++){
    const r=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32
    pixels.set([255,255,255,255*Math.max(0,1-r*r)**2],4*i)
  }
  const map=new T.DataTexture(pixels,64,64)
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  for(let i=0;i<16;i++){
    group.add(new T.Sprite(new T.SpriteMaterial({map,color:0x777776,depthWrite:false,opacity:0})))
  }
  return group
}

export function generatorPower(scene,camera,model){
  const lamps=[]
  for(let i=1;i<=5;i++){
    const bulb=scene.getObjectByName('lampada'+i+'_M_Vidro1_0')
    if(!bulb)continue
    const light=new T.PointLight(0xffce87,0,8)
    new T.Box3().setFromObject(bulb).getCenter(light.position)
    light.position.y-=.15
    scene.add(light)
    const off=bulb.material
    const on=new T.MeshBasicMaterial({color:0xffebbf})
    lamps.push({light,bulb,on,off})
  }
  function illuminate(power){
    for(const {light,bulb,on,off} of lamps){
      light.intensity=38*power
      bulb.material=power?on:off
    }
  }
  const home=model.position.clone()
  const smoke=exhaust()
  const shot=new T.PerspectiveCamera(57,1,.04,520)
  const duration=4.8
  function frame(){
    shot.aspect=camera.aspect
    shot.updateProjectionMatrix()
    if(time<1.35){
      // Slide past the engine, then cut into the kitchen before ignition lights it.
      shot.position.set(15.4-time*.95,2.95, -17.9-time*.24)
      shot.lookAt(13,2.65,-21.4)
    }else{
      const t=T.MathUtils.smoothstep(time,1.35,duration)
      shot.position.set(8.7+t*.8,3.45-.28*t,-27.3-.65*t)
      shot.lookAt(11.54,4.42-.73*t,-25.92)
    }
    return shot
  }
  let running=false,time=0,pulse=0
  function reset(wave,restored){
    running=wave>3 || (wave===3 && restored)
    time=running?duration:0
    pulse=0
    model.position.copy(home)
    smoke.removeFromParent()
    smoke.visible=false
    if(wave>=3)model.parent.add(smoke)
    illuminate(running?1:0)
  }
  function start(){
    running=true
    startGenerator()
  }
  function update(dt){
    if(!running)return
    time+=dt
    const strength=time<.8?.027:.009
    model.position.copy(home)
    model.position.x+=strength*Math.sin(time*117)
    model.position.y+=strength*Math.abs(Math.sin(time*93))
    if(time<.65)return
    if(time>=1.85){
      const flicker=time<2.35 && Math.sin((time-1.85)*31)<0
      illuminate(flicker?.09:1)
    }
    const distance=camera.position.distanceTo(model.parent.position)
    pulse-=dt
    if(pulse<=0 && distance<24){
      enginePulse((1-distance/24)**2)
      pulse=.094
    }
    smoke.visible=distance<65
    if(!smoke.visible)return
    smoke.children.forEach((p,i)=>{
      const age=time-.65-i*.15
      p.visible=age>=0
      if(!p.visible)return
      const t=(age%2.4)/2.4
      p.position.set(.73+.8*t+.14*t*Math.sin(i+time*3),1.19+2.5*t,.55+.28*t*Math.cos(i*7+time))
      p.scale.setScalar(.22+1.42*t)
      p.material.opacity=(time<1.6?.55:.26)*(1-t)**2
    })
  }
  return {reset,start,update,frame,get starting(){return running && time<duration}}
}
