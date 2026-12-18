import * as T from 'three'

// Fallback for school devices without WebGL2. Shares the indexed, vertex-lit
// Three meshes and perspective camera. Interpolate reciprocal depth on scanlines.
class SoftwareRenderer {
 ctx: CanvasRenderingContext2D
 frame!: ImageData
 pixels!: Uint32Array
 depth!: Float32Array
 tmp=new Float32Array(0)
 w=0; h=0
 playing=false
 constructor(public domElement:HTMLCanvasElement){
  this.ctx=domElement.getContext('2d')!
 }
 setPixelRatio(){}
 setSize(w:number,h:number){
  const scale=Math.min(1.6,Math.sqrt((this.playing?700000:1900000)/(w*h)))
  this.w=this.domElement.width=Math.max(1,Math.round(w*scale))
  this.h=this.domElement.height=Math.max(1,Math.round(h*scale))
  this.frame=this.ctx.createImageData(this.w,this.h)
  this.pixels=new Uint32Array(this.frame.data.buffer)
  this.depth=new Float32Array(this.pixels.length)
 }
 render(scene:T.Scene,cam:T.Camera){
  scene.updateMatrixWorld()
  cam.updateMatrixWorld()
  this.pixels.fill(0);this.depth.fill(0)
  const vp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const frustum=new T.Frustum().setFromProjectionMatrix(vp)
  const m=new T.Matrix4()
  const W=this.w,H=this.h
  scene.traverseVisible(obj=>{
   if(!(obj instanceof T.Mesh)||!frustum.intersectsObject(obj))return
   const e=m.multiplyMatrices(vp,obj.matrixWorld).elements
   const g=obj.geometry,p=g.attributes.position.array,c=g.attributes.color.array,id=g.index.array
   if(this.tmp.length<p.length*2)this.tmp=new Float32Array(p.length*2)
   const a=this.tmp
   for(let i=0,j=0;i<p.length;i+=3,j+=6){
    const x=p[i],y=p[i+1],z=p[i+2],d=x*e[3]+y*e[7]+z*e[11]+e[15]
    const inv=1/Math.max(.05,d)
    a[j]=(1+(x*e[0]+y*e[4]+z*e[8]+e[12])*inv)*W*.5
    a[j+1]=(1-(x*e[1]+y*e[5]+z*e[9]+e[13])*inv)*H*.5
    a[j+2]=inv
    const f=Math.max(0,Math.min(1,(d-14)/53)),fog=f*f*(3-2*f)
    a[j+3]=c[i]*(1-fog)+193*fog
    a[j+4]=c[i+1]*(1-fog)+227*fog
    a[j+5]=c[i+2]*(1-fog)+203*fog
   }
   for(let i=0;i<id.length;i+=3){
    let u=id[i]*6,v=id[i+1]*6,w=id[i+2]*6
    if((a[v]-a[u])*(a[w+1]-a[u+1]) >= (a[v+1]-a[u+1])*(a[w]-a[u]))continue
    if(a[u+1]>a[v+1]){const t=u;u=v;v=t}
    if(a[v+1]>a[w+1]){const t=w;w=v;v=t}
    if(a[u+1]>a[v+1]){const t=u;u=v;v=t}
    if(a[u+1]>=H||a[w+1]<=0||Math.max(a[u],a[v],a[w])<0||Math.min(a[u],a[v],a[w])>W)continue
    const slope=1/(a[w+1]-a[u+1])
    const end=Math.min(H,Math.ceil(a[w+1]-.5))
    for(let y=Math.max(0,Math.ceil(a[u+1]-.5));y<end;y++){
     const top=y+.5<a[v+1], l=top?u:v,r=top?v:w
     const t=(y+.5-a[u+1])*slope,k=(y+.5-a[l+1])/(a[r+1]-a[l+1])
     const X=a[u]+(a[w]-a[u])*t,Y=a[l]+(a[r]-a[l])*k
     const x0=Math.max(0,Math.ceil(Math.min(X,Y)-.5)),x1=Math.min(W,Math.ceil(Math.max(X,Y)-.5))
     if(x1<=x0)continue
     const dz=a[u+2]+(a[w+2]-a[u+2])*t
     const R=a[u+3]+(a[w+3]-a[u+3])*t,G=a[u+4]+(a[w+4]-a[u+4])*t,B=a[u+5]+(a[w+5]-a[u+5])*t
     const s=1/(Y-X),offset=x0+.5-X
     const dd=(a[l+2]+(a[r+2]-a[l+2])*k-dz)*s
     const dr=(a[l+3]+(a[r+3]-a[l+3])*k-R)*s
     const dg=(a[l+4]+(a[r+4]-a[l+4])*k-G)*s
     const db=(a[l+5]+(a[r+5]-a[l+5])*k-B)*s
     let depth=dz+dd*offset,red=R+dr*offset,green=G+dg*offset,blue=B+db*offset
     for(let j=y*W+x0,last=y*W+x1;j<last;j++){
      if(depth>this.depth[j]){
       this.depth[j]=depth
       this.pixels[j]=0xff000000|(blue<<16)|(green<<8)|red
      }
      depth+=dd;red+=dr;green+=dg;blue+=db
     }
    }
   }
  })
  this.ctx.putImageData(this.frame,0,0)
 }
}
export function renderer({canvas}:{canvas:unknown}){
 const el=canvas as HTMLCanvasElement
 const context=el.getContext('webgl2',{antialias:true,alpha:true})
 if(context){const gl=new T.WebGLRenderer({canvas:el,context,alpha:true,antialias:true});return gl} return new SoftwareRenderer(el) as unknown as T.WebGLRenderer
}
export function resolution(gl:T.WebGLRenderer,playing:boolean,w:number,h:number){
 if(gl instanceof SoftwareRenderer && gl.playing!==playing){
  gl.playing=playing
  gl.setSize(w,h)
 }
}
