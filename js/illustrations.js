// Decorative artwork. Only the charts in the visual lab encode data.
export function initArtwork(canvas, weave) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ctx = canvas.getContext('2d');
  const link = canvas.closest('a');
  const tau = Math.PI * 2;
  const points = [];
  let seed = 170;
  function random(){
    seed = Math.imul(seed,1664525)+1013904223 >>> 0;
    return seed / 4294967296;
  }
  for (let i=0; i<1450; i++) {
    points.push([random(),random(),random()**3,random()]);
  }

  // Orthographic projection of two helical strands. Far rungs are drawn first.
  function render(phase) {
    const {width:w,height:h} = canvas.getBoundingClientRect();
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 2);
    const width = Math.round(w*ratio), height = Math.round(h*ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width=width;
      canvas.height=height;
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,h);
    for (const [x,y,r,glow] of points) {
      ctx.fillStyle='rgba(212,244,217,'+glow*.48+')';
      ctx.beginPath();ctx.arc(x*w,y*h, .18+r*1.05,0,tau);ctx.fill();
    }

    const unit = Math.min(w/690,h/495);
    ctx.save();
    ctx.translate(.67*w, (w<470 ? .79 : .59)*h);
    ctx.rotate(w<470 ? -.51 : -.69);
    ctx.scale(unit,unit);
    const project = (x,k) => {
      const a = x/81+phase+k*Math.PI;
      const z = Math.sin(a);
      return {x:x+z*12,y:Math.cos(a)*92+Math.sin(x/170)*20,z};
    };
    const particles = [];
    for(let x=-660;x<660;x+=15) {
      const a=project(x,0), b=project(x,1);
      ctx.strokeStyle='rgba(200,232,212,.42)';
      ctx.lineWidth=1.2;
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
      for(let i=1;i<10;i++) {
        const t=i/10;
        particles.push({x:a.x*(1-t)+b.x*t,y:a.y*(1-t)+b.y*t,z:a.z*(1-2*t),r:1.65,c:i<5?0:1});
      }
    }
    for(let x=-660;x<660;x+=2) {
      for(let k=0;k<2;k++) {
        const v=project(x,k);
        particles.push({...v,r:x%10===0?4.6:2,c:k});
        for(let j=0;j<6;j++){
          const [p,q,r] = points[(x+660+j*197+k)%points.length];
          particles.push({x:v.x+(p-.5)*28,y:v.y+(q-.5)*(30+65*r),z:v.z+r*.18,r:.45+p*1.35,c:k});
        }
      }
    }
    particles.sort((a,b)=>a.z-b.z);
    for(const p of particles) {
      ctx.globalAlpha=Math.min(1,(.66+.32*p.z)*(p.r<2?.79:1));
      ctx.fillStyle=p.c?'#c4eee0':'#ffe2aa';
      ctx.beginPath();ctx.arc(p.x,p.y,p.r*(1+.25*p.z),0,tau);ctx.fill();
      if(p.r>4) {
        ctx.fillStyle='#fffced';
        ctx.beginPath();ctx.arc(p.x-1,p.y-1,1.75,0,tau);ctx.fill();
      }
    }
    ctx.restore();
  }

  let angle=0, frame, previous=0;
  function tick(time){
    if(!previous || time-previous>40){
      if(previous) angle+=Math.min(time-previous,100)*.00063;
      previous=time;
      render(angle);
    }
    frame=requestAnimationFrame(tick);
  }
  function stop(){cancelAnimationFrame(frame);previous=0;frame=null;}
  function start(){
    if(!motion.matches && !frame && canvas.offsetWidth) frame=requestAnimationFrame(tick);
  }
  link.addEventListener('pointerenter',start);
  link.addEventListener('pointerleave',stop);
  link.addEventListener('focus',start);
  link.addEventListener('blur',stop);
  motion.addEventListener('change',stop);
  new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)stop()}).observe(canvas);
  new ResizeObserver(()=>render(angle)).observe(canvas);

  let paths='';
  for(let i=0;i<100;i++){
    const a=i*tau/100;
    const u=98+28*Math.cos(3*a);
    const v=36*Math.sin(3*a);
    paths+='<ellipse rx="'+u+'" ry="44" cx="'+v+'" cy="34" transform="rotate('+i*3.6+')" stroke="'+
      (i%12===0?'#ae4431':'#26675a')+'" opacity="'+(i%12===0?.86:.53)+'"/>';
  }
  weave.innerHTML='<g transform="translate(150 150)" fill="none" stroke-width=".9">'+paths+'</g>';
}
