// Count decoded asset bytes, including responses served from the browser cache.
export async function downloadAssets(urls,report,expected=0){
  const sizes=new Map()
  let bytes=0
  const start=performance.now()
  const samples=[[start,0]]
  function update(done=false){
    const now=performance.now()
    while(samples.length>1 && samples[1][0]<=now-1000)samples.shift()
    const [since,previous]=done?[start,0]:samples[0]
    const speed=(bytes-previous)*1000/Math.max(1,now-since)
    const total=sizes.size===urls.length?[...sizes.values()].reduce((a,b)=>a+b,0):expected
    report(bytes,total,speed,done)
    samples.push([now,bytes])
  }
  async function read(url){
    const response=await fetch(url)
    if(!response.ok)throw new Error('Asset unavailable: '+url)
    const size=Number(response.headers.get('content-length'))
    if(size>0 && !response.headers.get('content-encoding'))sizes.set(url,size)
    if(!response.body || !report){
      const buffer=await response.arrayBuffer()
      bytes+=buffer.byteLength
      sizes.set(url,buffer.byteLength)
      return buffer
    }
    let length=0
    const reader=response.body.getReader()
    const chunks=[]
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      length+=value.byteLength
      bytes+=value.byteLength
      chunks.push(value)
    }
    sizes.set(url,length)
    const data=new Uint8Array(length)
    let offset=0
    for(const chunk of chunks){
      data.set(chunk,offset)
      offset+=chunk.byteLength
    }
    return data.buffer
  }
  if(report)update()
  const timer=report?setInterval(update,200):null
  try{
    const buffers=await Promise.all(urls.map(read))
    if(report)update(true)
    return buffers
  }finally{
    clearInterval(timer)
  }
}
