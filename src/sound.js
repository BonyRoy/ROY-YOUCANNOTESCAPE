// Short procedural sounds, unlocked by the player's first gesture.
let ctx,master,noise,beat=0,growl=0,travel=0
export function audioOn(){
  if(!window.AudioContext) return
  if(!ctx){
    ctx=new AudioContext()
    master=ctx.createDynamicsCompressor()
    master.connect(ctx.destination)
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
  }
  ctx.resume()
}
export function audioOff(){ctx?.suspend()}

function voice(type,hz,end,duration,volume,delay=0,pan=0){
  if(!ctx) return
  const time=ctx.currentTime+delay
  const src=type==='noise'?ctx.createBufferSource():ctx.createOscillator()
  const filter=ctx.createBiquadFilter(),gain=ctx.createGain(),balance=ctx.createStereoPanner()
  if(type==='noise'){
    src.buffer=noise
    filter.type='bandpass'
    filter.Q.value=.8
  }else{
    src.type=type
    filter.frequency.value=type==='sawtooth'?420:3000
  }
  const freq=type==='noise'?filter.frequency:src.frequency
  freq.setValueAtTime(hz,time)
  freq.exponentialRampToValueAtTime(end,time+duration)
  balance.pan.value=pan
  gain.gain.setValueAtTime(0,time)
  gain.gain.linearRampToValueAtTime(volume,time+Math.min(duration*.17,.035))
  gain.gain.exponentialRampToValueAtTime(.0001,time+duration)
  src.connect(filter).connect(gain).connect(balance).connect(master)
  src.start(time)
  src.stop(time+duration)
}
export function shot(pump=false){
  if(pump){
    voice('noise',1100,65,1.1,.85)
    voice('sine',125,30,.48,.58)
    voice('noise',2700,700,.16,.28,.42)
    voice('noise',780,2400,.13,.28,.63)
  }
  voice('noise',6500,1300,.095,.67)
  voice('sine',175,42,.29,.38)
  voice('noise',950,130,.7,.42)
  voice('noise',1500,300,.62,.105,.13)
}
export function click(){voice('noise',3700,980,.07,.22)}
export function tickSound(dt,hp,distance,nearest,pan){
  travel+=distance
  if(travel>1.48){
    travel%=1.48
    voice('noise',900+Math.random()*400,220,.22,.14)
    voice('sine',98,48,.14,.084)
  }
  beat-=dt
  const stress=1-hp/100
  if(beat<=0 && hp){
    beat=60/(62+94*stress)
    voice('sine',105,45,.16,.045+.17*stress)
    voice('sine',91,52,.14,.03+.12*stress,beat*.25)
  }
  growl-=dt
  if(growl<=0 && nearest<22){
    growl=.75+Math.random()*1.65
    const vol=.3/(1+.18*nearest), pitch=70+Math.random()*35
    voice('sawtooth',pitch,pitch*.55,1.3,vol,0,pan)
    voice('sawtooth',pitch*1.07,pitch*.61,1.1,vol*.7,.06,pan)
    voice('noise',650,180,1.3,vol*1.6,.04,pan)
  }
}

export function rotorBeat(level,pan){
  voice('noise',225,80,.19,.64*level,0,pan)
  voice('sine',74,47,.13,.22*level,0,pan)
  voice('noise',1350,430,.18,.09*level,0,pan)
}
export function lastHeartbeat(){
  voice('sine',110,42,.29,.31)
  voice('sine',85,49,.21,.22,.23)
}

export function startGenerator(){
  click()
  // Starter motor turns over, catches, then settles into a lower rumble.
  voice('sawtooth',78,195,.85,.17)
  for(let i=0;i<5;i++){
    const t=i*.15
    voice('noise',750,115,.16,.36,t)
    voice('sine',110,43,.2,.24,t)
  }
  voice('noise',480,90,.88,.46,.65)
  voice('sawtooth',112,46,1.45,.28,.66)
}
export function enginePulse(level){
  voice('sawtooth',46,41,.23,.085*level)
  voice('noise',190,80,.13,.16*level)
}

export function eruption(){
  voice('noise',155,48,2.2,.7)
  voice('sine',80,29,1.2,.42)
  for(let i=0;i<13;i++)voice('noise',1100,90,.25,.24,i*.095,Math.sin(i)*.55)
}
export function mutantRoar(){
  voice('sawtooth',97,34,1.7,.32)
  voice('sawtooth',105,41,1.5,.26)
  voice('noise',560,125,1.55,.57)
}

// Share the game's audio clock so pointer unlock and mobile pause suspend speech.
export function narrate(wave){
  const context=ctx
  let source, stopped=false
  const start=context?.currentTime
  if(context)fetch(`/narration/wave-${wave}.mp3`)
    .then(response=>response.arrayBuffer())
    .then(bytes=>context.decodeAudioData(bytes))
    .then(buffer=>{
      const offset=context.currentTime-start
      if(stopped || offset>=buffer.duration)return
      source=context.createBufferSource()
      source.buffer=buffer
      source.connect(master)
      source.start(0,offset)
    }).catch(error=>console.warn('Narration unavailable',error))
  return ()=>{
    stopped=true
    source?.stop()
  }
}
