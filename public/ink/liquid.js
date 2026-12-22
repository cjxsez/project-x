/* Project X · ink on paper. All distances in velocity-grid cells, time in seconds. */
class Ink {
  constructor(width,height,seed,random=Math.random){
    this.w=width;this.h=height;this.W=2*width;this.H=2*height
    this.rnd=random
    this.scale=Math.min(width,height)/144
    this.drops=[];this.time=0;this.sink=new Float32Array(width*height)
    const volume=width*height
    for(let prop of ['u','v','backU','backV','p','rhs','curl','airU','airV','shearU','shearV'])this[prop]=new Float32Array(volume)
    for(let prop of ['dye','next','sheet'])this[prop]=new Float32Array(volume*4)
    // An incompressible, low-frequency current. The scene is still at the instant of loading.
    for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k++){
      const x=i/this.scale,y=j/this.scale
      this.airU[k]=1.9*Math.cos(.102*y+.039*x)+1.3*Math.sin(.071*y-.057*x+.5)+.65*Math.cos(.18*y+.17*x)+3*Math.sin(.032*y+.2)
      this.airV[k]=-.73*Math.cos(.102*y+.039*x)+1.04*Math.sin(.071*y-.057*x+.5)-.615*Math.cos(.18*y+.17*x)+2*Math.cos(.053*x)
      this.shearU[k]=1.5*Math.cos(.063*y-.099*x)+.62*Math.cos(.22*y+.2*x)+2.7*Math.sin(.057*y+.9)
      this.shearV[k]=2.357*Math.cos(.063*y-.099*x)-.564*Math.cos(.22*y+.2*x)+4*Math.sin(.041*x-.45)
    }
    const W=this.W,H=this.H
    for(let j=0,k=0;j<H;j++)for(let i=0;i<W;i++,k++){
      const y=(j+.5)/H,x=(i+.5)/W
      this.sheet[k]=233.24-4.05*(2*x-1)**2-3.35*(2*y-1)**2
      // Crop about the active fold on narrow screens.
      let a=Math.min(1,W/H*321/512),b=Math.min(1,H/W*512/321)
      let gx=Math.max(0,Math.min(510.999,(x*a+.554*(1-a))*512-.5))
      let gy=Math.max(0,Math.min(319.999,(y*b+.464*(1-b))*321-.5))
      let k0=(gx|0)+512*(gy|0),fx=gx%1,fy=gy%1
      this.dye[k]=((seed[k0]*(1-fx)+seed[k0+1]*fx)*(1-fy)+(seed[k0+512]*(1-fx)+seed[k0+513]*fx)*fy)/3
    }
  }
  // A jet of momentum, then projection of its velocity onto a solenoidal field.
  jet(x,y,vx,vy,r,amount){
    const {u,v,dye,w,h,W}=this
    const r2=1/(r*r), edge=r*2.5
    for(let j=Math.max(1,(y-edge)|0);j<Math.min(h-1,y+edge);j++){
      for(let i=Math.max(1,(x-edge)|0);i<Math.min(w-1,x+edge);i++){
        let a=i-x,b=j-y,q=Math.exp(-r2*(a*a+b*b)),k=i+j*w
        u[k]+=vx*q;v[k]+=vy*q
        if(amount>0){
          let d=amount*q*q*1.35,k0=i*2+j*2*W
          dye[k0]+=d;dye[k0+1]+=d;dye[k0+W]+=d;dye[k0+W+1]+=d
        }
      }
    }
  }
  stir(ax,ay,bx,by,weight=1){
    const {w,h,scale:s}=this
    const dx=(bx-ax)*w,dy=(by-ay)*h,d=Math.hypot(dx,dy)
    if(d<.04)return
    const len=Math.min(d,16*s),n=Math.ceil(len/(2.5*s))
    const velocity=Math.min(80*s,18*d)*weight/n
    for(let i=1;i<=n;i++){
      let z=(1-i/n)*len/d
      this.jet(bx*w-dx*z,by*h-dy*z,velocity*dx/d,velocity*dy/d,6.4*s,Math.min(4,d*.64)*weight/n)
    }
  }
  drop(x,y,strength=1){
    const {w,h,rnd,scale:s}=this
    const angle=rnd()*Math.PI*2
    for(let k=0;k<7;k++){
      let a=angle+k*.93, rad=s*(10+21*rnd()), rot=a+1.4+2.7*rnd(), force=(78+131*rnd())*s*(strength+.88)*.52
      this.jet(x*w+Math.cos(a)*rad,y*h+Math.sin(a)*rad,Math.cos(rot)*force,Math.sin(rot)*force,(4+6*rnd())*s,0)
    }
    this.drops.push({x:x*w,y:y*h,a:angle,t:0,amp:strength,phase:rnd()*6})
    if(this.drops.length>7)this.drops.shift()
    // Three unequal filaments break symmetry before the pressure wave expands.
    for(let n=0;n<4;n++){
      let a=angle+n*1.67,r=(1+rnd()*3.5)*s,f=(29+rnd()*24)*s*Math.min(1,strength+.28)
      this.jet(x*w+Math.cos(a)*r,y*h+Math.sin(a)*r,f*Math.cos(a+.43),f*Math.sin(a+.43),(1.75+rnd()*2)*s,(80+390*rnd())*strength)
    }
  }
  advance(dt){
    this.sink.fill(0);const sink=this.sink;const {w,h,W,H,u,v,backU:U,backV:V,airU,airV,shearU,shearV,p,rhs,curl,dye,next,scale:s}=this
    this.time+=dt
    const t=this.time,fade=Math.exp(-1.05*dt),mixA=Math.cos(.54*t+.52)*s,mixB=Math.sin(.48*t-.47)*s
    const end=w*(h-1),smooth=Math.exp(-dt*.282)
    for(let j=1;j<h-1;j++)for(let i=1,k=j*w+1;i<w-1;i++,k++){
      let x=Math.min(w-1.001,Math.max(0,i-dt*u[k])),y=Math.min(h-1.001,Math.max(0,j-dt*v[k]))
      let a=x|0,b=y|0,q=a+b*w
      x-=a;y-=b
      U[k]=fade*((u[q]*(1-x)+u[q+1]*x)*(1-y)+(u[q+w]*(1-x)+u[q+w+1]*x)*y)
      V[k]=fade*((v[q]*(1-x)+v[q+1]*x)*(1-y)+(v[q+w]*(1-x)+v[q+w+1]*x)*y)
    }
    for(let k=w;k<end;k++){
      curl[k]=.5*(V[k+1]-V[k-1]-U[k+w]+U[k-w])
    }
    for(let k=w;k<end;k++){
      let ex=Math.abs(curl[k+1])-Math.abs(curl[k-1]),ey=Math.abs(curl[k+w])-Math.abs(curl[k-w])
      let mag=dt*3*curl[k]/Math.sqrt(.0001+ex*ex+ey*ey)
      U[k]+=mag*ey;V[k]-=mag*ex
    }
    for(let k=w;k<end;k++){
      rhs[k]=-.5*(U[k+1]-U[k-1]+V[k+w]-V[k-w])
      p[k]*=.68
    }
    for(let n=0;n<9;n++){
      for(let j=1;j<h-1;j++)for(let k=j*w+1,b=k+w-2;k<b;k++)
        p[k]+=.37*(p[k-1]+p[k+1]+p[k-w]+p[k+w]+rhs[k]-4*p[k])
    }
    for(let j=1;j<h-1;j++)for(let k=j*w+1,b=k+w-2;k<b;k++){
      u[k]=Math.min(175,Math.max(-175,U[k]-.5*(p[k+1]-p[k-1])))
      v[k]=Math.min(175,Math.max(-175,V[k]-.5*(p[k+w]-p[k-w])))
    }
    // The velocity of the bath adds to, but is independent of, the local stir.
    for(let k=0;k<w*h;k++){
      U[k]=u[k]+(airU[k]*mixA+shearU[k]*mixB)*.74
      V[k]=v[k]+(airV[k]*mixA+shearV[k]*mixB)*.74
    }
    for(const d of this.drops){
      d.t+=dt
      let time=d.t,phase=d.phase
      const spread=Math.min(1,d.amp+.26)
      const R=(7+31*(1-Math.exp(-time*1.79)))*s*spread
      let cx=d.x+time*Math.cos(d.a)*3*s,cy=d.y+time*Math.sin(d.a)*3*s
      const rate=s*spread*47*Math.exp(-time*1.43),rMax=R*2.35
      for(let j=Math.max(1,(cy-rMax)|0);j<Math.min(h-1,cy+rMax);j++){
        for(let i=Math.max(1,(cx-rMax)|0);i<Math.min(w-1,cx+rMax);i++){
          let X=(i-cx)/R,Y=(j-cy)/R,z=X*X+Y*Y,k=i+j*w
          if(z>4.3)continue
          let a=Math.atan2(Y,X),r=Math.sqrt(z+.001)
          let angular=Math.sin(2*a+phase+.94*time)+.69*Math.sin(4*a-d.a+.4*r)+.28*Math.sin(9*a+1.51*time)
          let f=rate*Math.exp(-z*.56)/Math.sqrt(z+.036)
          let radial=f*(1.07+.295*angular),side=f*(Math.cos(3*a+phase+time*.58)*.29+.21*Math.cos(5*a-d.a)+.26)
          const center=1/(1+2.4*z)
          const dr=rate/(R+.01)
          sink[k]+=dt*dr*center*center*1.95*(.91+.51*angular)
          U[k]+=X*radial-Y*side;V[k]+=Y*radial+X*side
        }
      }
    }
    while(this.drops.length&&this.drops[0].t>2.9)this.drops.shift()
    // Advect optical density at twice the velocity resolution in each direction.
    for(let j=1;j<H-1;j++){
      let b=(j-1)>>1,fy=(j&1)?.25:.75
      for(let i=1,k=j*W+1;i<W-1;i++,k++){
        let c=((i-1)>>1)+b*w,fx=(i&1)?.25:.75
        let vx=(U[c]*(1-fx)+U[c+1]*fx)*(1-fy)+(U[c+w]*(1-fx)+U[c+w+1]*fx)*fy
        let vy=(V[c]*(1-fx)+V[c+1]*fx)*(1-fy)+(V[c+w]*(1-fx)+V[c+w+1]*fx)*fy
        let x=Math.min(W-1.0001,Math.max(0,i-2*dt*vx)),y=Math.min(H-1.0001,Math.max(0,j-2*dt*vy))
        let a=x|0,r=y|0,q=a+r*W
        x-=a;y-=r
        let val=(dye[q]*(1-x)+dye[q+1]*x)*(1-y)+(dye[q+W]*(1-x)+dye[q+W+1]*x)*y
        next[k]=Math.min(535,val*smooth/(1+sink[c]))
      }
      next[j*W]=next[j*W+1];next[j*W+W-1]=next[j*W+W-2]
    }
    next.copyWithin(0,W,2*W);next.copyWithin((H-1)*W,(H-2)*W,(H-1)*W)
    this.dye=next;this.next=dye
  }
  render(rgba){
    const {W,H,dye:d,sheet}=this,N=W*H
    // Smooth low-density smoke, with a cool grey shoulder and charcoal at saturation.
    for(let i=0,j=0;i<N;i++,j+=4){
      let r=i>W&&i<N-W-1?(d[i]*4+d[i+1]+d[i-1]+d[i+W]+d[i-W])*.125:d[i]
      let base=sheet[i]
      if(r>120)r=120+102*(1-Math.pow(102/(r-18),1.93))
      let tone=base-r,blue=Math.min(r*.208,15.3)*(1-Math.max(0,r-133)/96)
      rgba[j]=tone;rgba[j+1]=tone+blue*.283;rgba[j+2]=tone-2+blue;rgba[j+3]=255
    }
  }
}
