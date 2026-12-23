const SVG='http://www.w3.org/2000/svg'

export function playIntro(){
  const curtain=document.createElement('div')
  curtain.id='intro'
  curtain.setAttribute('aria-hidden','true')
  const source=document.querySelector('h1 svg')
  const [x0,y0,vbW,vbH]=source.getAttribute('viewBox').split(/\s+/).map(Number)
  const stage=document.createElement('div')
  stage.className='intro-title'
  stage.style.aspectRatio=`${vbW} / ${vbH}`
  const letters=[]
  source.querySelectorAll('path').forEach(path=>{
    const [,tx,ty]=path.getAttribute('transform').match(/translate\(([-.\d]+)\s+([-.\d]+)\)/).map(Number)
    const svg=document.createElementNS(SVG,'svg')
    svg.setAttribute('class','intro-letter')
    svg.setAttribute('viewBox',`-14 ${y0} 128 ${vbH}`)
    svg.style.left=`${((tx-14-x0)/vbW)*100}%`
    svg.style.width=`${(128/vbW)*100}%`
    const glyph=path.cloneNode(true)
    glyph.setAttribute('transform',`translate(0 ${ty})`)
    svg.append(glyph)
    stage.append(svg)
    letters.push(svg)
  })
  curtain.append(stage)
  document.body.append(curtain)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const timing={duration:4500,fill:'forwards'}
  if(!reduced){
    // Edge-to-edge flicker behind the lettering, including the corners.
    const flicker=document.createElement('div')
    flicker.style.cssText='position:absolute;inset:0;opacity:0;pointer-events:none;background:repeating-linear-gradient(0deg,#0002 0 1px,transparent 1px 4px),linear-gradient(115deg,#844440,#502528 55%,#805452)'
    curtain.prepend(flicker)
    flicker.animate([
      [0,0],[.26,0],[.264,.55],[.287,.32],[.292,0],
      [.548,0],[.553,.85],[.57,.43],[.61,0],
      [.831,0],[.834,.64],[.856,.5],[.86,0],[1,0]
    ].map(([offset,opacity])=>({offset,opacity})),timing)
    letters.forEach((letter,i)=>{
      letter.animate([
        {opacity:0,transform:'translate3d(0,36px,0)'},
        {opacity:.45,transform:'translate3d(0,-6px,0)',offset:.55},
        {opacity:1,transform:'translate3d(0,0,0)'}
      ],{delay:220+i*57,duration:440,fill:'both'})
    })
    stage.animate([
      {transform:'scale(.78) rotate(-4deg)',easing:'ease-out'},
      {offset:.32,transform:'scale(.96) rotate(-2deg)'},
      {offset:.52,transform:'scale(1) rotate(-2deg)',easing:'ease-in-out'},
      {offset:.61,transform:'scale(1.09) rotate(-3deg)',easing:'ease-out'},
      {offset:.72,transform:'scale(1.05) rotate(-2deg)'},
      {offset:.87,transform:'scale(1.08) rotate(-2deg)',easing:'ease-in'},
      {transform:'scale(1.22) rotate(-2deg)'}
    ],timing)
  }
  const settled=new Promise(resolve=>setTimeout(resolve,4500))
  const briefing=document.querySelector('#briefing')
  const ok=briefing.querySelector('button')
  const meter=briefing.querySelector('#loadMeter')
  const bar=meter.querySelector('progress')
  const detail=meter.querySelector('small span')
  function progress(value,message='Forest ready'){
    detail.textContent=message
    meter.classList.toggle('ready',value===100)
    bar.value=value
    meter.querySelector('output').textContent=value+'%'
    meter.querySelector('label').textContent=value===100?'Ready':value>=90?'Preparing graphics':value>=80?'Building the world':value>=40?'Preparing models':'Downloading assets'
  }
  const [amount,rate]=meter.querySelectorAll('.transfer span')
  function transfer(bytes,total,speed,done){
    const mb=n=>(n/1e6).toFixed(2)
    amount.textContent=mb(bytes)+' MB'+(total?' / '+mb(total)+' MB':' downloaded')
    rate.textContent=(done?'Avg. ':'')+mb(speed)+' MB/s'
    const value=done?40:total?Math.min(40,Math.round((bytes/total)*40)):0
    progress(value,done?'Downloads complete':'Downloading game assets')
  }
  const shown=settled.then(async()=>{
    briefing.hidden=false
    await curtain.animate([{opacity:1},{opacity:0}],{duration:500,fill:'forwards'}).finished
    curtain.remove()
    ok.focus({preventScroll:true})
  })
  // Keep the briefing up while the forest finishes loading.
  const accepted=new Promise(resolve=>{
    ok.onclick=()=>{
      ok.disabled=true
      ok.hidden=true
      meter.hidden=false
      meter.scrollIntoView({block:"nearest"})
      resolve()
    }
  })
  return {
    settled:shown,progress,transfer,
    async reveal(failed=false){
      await shown
      if(!failed){
        await accepted
        progress(100)
        await new Promise(requestAnimationFrame)
      }
      if(!reduced)await briefing.animate([{opacity:1},{opacity:0}],{duration:250}).finished
      briefing.remove()
    }
  }
}
