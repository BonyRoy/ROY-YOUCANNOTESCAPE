import * as T from 'three'

// Dimensions in millimetres, in the pistol's forward-facing coordinate system.
export function makeHand(){
  const hand=new T.Group()
  hand.scale.setScalar(.001)
  const material=color=>new T.MeshStandardMaterial({color,roughness:.88})
  const leather=material(0x302d29), panel=material(0x514d40)
  const rubber=material(0x191a19), cloth=material(0x50543b)

  // Elliptical cross sections from the knuckles back along the arm.
  function loft(mat,rings){
    const vertices=[],indices=[],count=16
    rings.forEach(([x,y,z,w,h],i)=>{
      for(let j=0;j<count;j++){
        const a=j*Math.PI*2/count
        vertices.push(x+w*Math.cos(a),y+h*Math.sin(a),z)
        if(!i) continue
        const k=i*count+j, next=i*count+(j+1)%count
        indices.push(k-count,next-count,k,k,next-count,next)
      }
    })
    const end=(rings.length-1)*count
    for(let i=1;i<count-1;i++) indices.push(0,i+1,i,end,end+i,end+i+1)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    hand.add(new T.Mesh(geo,mat))
  }
  loft(leather,[[24,-99,66,7,14],[27,-98,82,15,37],[30,-99,112,19,46],
    [28,-99,140,20,46],[20,-99,161,32,41],[20,-103,181,36,34],[29,-111,210,34,31]])
  loft(panel,[[30,-71,88,5,4],[33,-68,105,12,12],[32,-69,136,14,13],[27,-70,163,15,10],[28,-79,184,7,4]])
  loft(cloth,[[23,-108,193,34,29],[36,-115,220,43,40],[48,-122,235,48,44],
    [55,-128,245,44,41],[66,-137,260,51,48],[150,-205,410,66,60]])
  loft(rubber,[[20,-103,177,37,34],[21,-104,181,39,36],[32,-112,207,40,37],[34,-114,211,38,35]])
  loft(panel,[[24,-106,187,40,37],[29,-110,201,41,38]])

  function finger(points,r,mat=leather){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const digit=new T.Group()
    digit.add(new T.Mesh(new T.TubeGeometry(path,22,r,10,false),mat))
    for(const t of [0,1]){
      const tip=new T.Mesh(new T.SphereGeometry(r,12,8),mat)
      tip.position.copy(path.getPoint(t))
      digit.add(tip)
    }
    hand.add(digit)
    return digit
  }
  for(const [y,z,r] of [[-100,72,10.5],[-121,79,10],[-140,87,9]]){
    finger([[31,y,110],[26,y,z+6],[15,y,z-6],[-9,y,z-6],[-22,y,z+5],[-22,y,z+26]],r)
  }
  finger([[17,-91,164],[-6,-79,161],[-24,-72,139],[-26,-68,114],[-25,-77,88]],13)
  const index=finger([[34,-79,105],[29,-65,78],[23,-61,47],[9,-62,35],[-9,-64,35]],10,panel)
  hand.name='Gloved right hand'
  return {hand,index}
}
