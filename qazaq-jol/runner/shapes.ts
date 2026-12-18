import * as T from 'three'
export const pi=Math.PI
const shapes=new Map<string,T.BufferGeometry>()
const cache=(id:string,fn:()=>T.BufferGeometry)=>{
 if(!shapes.has(id))shapes.set(id,fn())
 return shapes.get(id)!
}
const box=new T.BoxGeometry()
const light=new T.Vector3(-.48,.78,.53).normalize()
const mat=new T.MeshBasicMaterial({vertexColors:true})
// Bake soft sky fill, warm key and cool shadows into the vertices of each batch.
export class Art {
 pos:number[]=[]; col:number[]=[]; idx:number[]=[]
 add(g:T.BufferGeometry,c:string,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,ry=0,rx=0){
  const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(w,h,d))
  const normal=new T.Matrix3().getNormalMatrix(matrix),n=new T.Vector3(),p=new T.Vector3()
  const base=this.pos.length/3, color=new T.Color(c).convertLinearToSRGB()
  for(let i=0;i<g.attributes.position.count;i++){
   p.fromBufferAttribute(g.attributes.position,i).applyMatrix4(matrix)
   n.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(normal)
   let a=Math.max(0,n.dot(light)), b=.79+.28*a+.06*n.y
   const rim=Math.pow(Math.max(0,-.68*n.x+.47*n.y+.58*n.z),12)
   this.pos.push(p.x,p.y,p.z)
   this.col.push(Math.min(255,255*color.r*b+rim*18), Math.min(255,255*color.g*b+rim*16+4), Math.min(255,255*color.b*(.89+.14*a+.05*n.y)+rim*12+7))
   if(!g.index)this.idx.push(base+i)
  }
  if(g.index)for(const i of g.index.array)this.idx.push(i+base)
 }
 box(c:string,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,ry=0,rx=0){
  this.add(box,c,x,y,z,w,h,d,rz,ry,rx)
 }
 ball(c:string,x:number,y:number,z:number,w:number,h=w,d=w,rz=0,segments=12,ry=0){
  this.add(cache('b'+segments,()=>new T.SphereGeometry(1,segments,Math.ceil(segments*.65))),c,x,y,z,w,h,d,rz,ry)
 }
 cyl(c:string,x:number,y:number,z:number,r:number,h:number,top=r,s=12,rz=0,rx=0){
  this.add(cache('c'+top/r+':'+s,()=>new T.CylinderGeometry(top/r,1,1,s)),c,x,y,z,r,h,r,rz,0,rx)
 }
 line(c:string,x:number,y:number,z:number,X:number,Y:number,Z:number,r:number){
  const a=new T.Vector3(X-x,Y-y,Z-z),len=a.length()
  const e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),a.normalize()),'YXZ')
  this.add(cache('l',()=>new T.CylinderGeometry(1,1,1,7)),c,(x+X)/2,(y+Y)/2,(z+Z)/2,r,len,r,e.z,e.y,e.x)
 }
 mesh(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  g.setAttribute('color',new T.Uint8BufferAttribute(this.col.map(Math.round),3,true))
  g.setIndex(this.idx)
  return new T.Mesh(g,mat)
 }
}
