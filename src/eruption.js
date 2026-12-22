import * as T from 'three'
import {eruption,mutantRoar} from './sound.js'

export function entrance(actor,body,mixer){
  const shot=new T.PerspectiveCamera(58,1,.05,180)
  const debris=new T.Group()
  actor.add(debris)
  const rock=new T.DodecahedronGeometry(1)
  const earth=new T.MeshStandardMaterial({color:0x543724,flatShading:true})
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d')
  const gradient=ctx.createRadialGradient(32,32,0,32,32,32)
  gradient.addColorStop(0,'#c5a17b')
  gradient.addColorStop(1,'#93725200')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,64,64)
  const map=new T.CanvasTexture(canvas)
  for(let i=0;i<54;i++){
    const p=i<32?new T.Mesh(rock,earth):new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}))
    debris.add(p)
  }
  let t=0,active=false
  function reset(enabled){
    active=debris.visible=enabled
    t=0
    body.position.y=enabled?-3.8:.04
    body.rotation.set(0,0,0)
  }
  function frame(dt,player,audible=true){
    if(!active)return shot
    if(audible && !t && dt)eruption()
    if(audible && t<1.65 && t+dt>=1.65)mutantRoar()
    t+=dt
    mixer.update(dt)
    const ease=T.MathUtils.smoothstep
    const rise=.55*ease(t,.25,1.1)+.45*ease(t,1.12,2.05)
    const roar=Math.sin(Math.PI*ease(t,1.65,3.35))
    body.position.y=-3.8+3.84*rise
    body.rotation.x=.32*(1-rise)-.24*roar
    body.rotation.z=.08*Math.sin(t*8)*(1-rise)
    debris.children.forEach((p,i)=>{
      const age=t-(i%9)*.14
      const angle=i*2.4
      const speed=3.7+i%5*.73
      const y=p.isSprite?.16+age*.48:age*(speed-5*age)
      p.visible=age>0 && y>0
      if(!p.visible)return
      const r=.48+age*(.9+i%4*.34)
      p.position.set(Math.cos(angle)*r,y,Math.sin(angle)*r)
      if(p.isSprite){
        p.scale.setScalar(.7+age*1.55)
        p.material.opacity=.62*(1-ease(age,.25,2.1))
      }else{
        p.scale.setScalar(.05+i%6*.024)
        p.rotation.set(age*6,angle,age*4)
      }
    })
    const pos=actor.position
    actor.rotation.y=Math.atan2(player.position.x-pos.x,player.position.z-pos.z)
    const angle=actor.rotation.y+.33-.52*ease(t,0,3.6)
    const range=(6.3-1.7*rise)/Math.min(1,Math.max(.55,player.aspect))
    shot.aspect=player.aspect
    shot.updateProjectionMatrix()
    shot.position.set(pos.x+range*Math.sin(angle),pos.y+1.35-.48*rise,pos.z+range*Math.cos(angle))
    const shake=(1-rise)*.065+roar*.038
    shot.lookAt(pos.x+shake*Math.sin(t*51),pos.y+.18+1.62*rise+shake*Math.sin(t*74),pos.z)
    if(t>=3.6)reset(false)
    return shot
  }
  return {reset,frame,get active(){return active}}
}
