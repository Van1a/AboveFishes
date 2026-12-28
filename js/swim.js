/* Fish swim around inside their own zone. Positions are map units. */
const inPoly=(x,y,p)=>{let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside}return inside};
const poly=s=>s.split(" ").map(c=>c.split(",").map(Number));
const M=9; // keep this far from an edge

export function startSwimming(map,items,place){
  const areas=map.areas.map(a=>({zone:a.zone,pts:poly(a.points)}));
  const lake=poly(map.lakeOutline), land=(map.obstacles||[]).map(poly);

  /* where may a fish of this zone go, starting from (hx,hy)? */
  function region(zone,hx,hy){
    let inside, blocked=land;
    if(zone==="lake"){inside=[lake];blocked=[...land,...areas.map(a=>a.pts)]}
    else{
      const own=areas.filter(a=>a.zone===zone);
      // zones with several areas: each fish stays in the one it starts in
      inside=[(own.find(a=>inPoly(hx,hy,a.pts))||own[0]).pts];
      if(zone==="pier")blocked=[...land,...areas.filter(a=>a.zone==="shallow").map(a=>a.pts)];
    }
    const ok=(x,y)=>inPoly(x,y,inside[0])&&!blocked.some(p=>inPoly(x,y,p));
    return (x,y)=>ok(x,y)&&ok(x-M,y)&&ok(x+M,y)&&ok(x,y-M)&&ok(x,y+M);
  }
  const clear=(ok,x1,y1,x2,y2)=>{const n=Math.ceil(Math.hypot(x2-x1,y2-y1)/8);
    for(let i=1;i<=n;i++)if(!ok(x1+(x2-x1)*i/n,y1+(y2-y1)*i/n))return false;return true};

  const fish=items.filter(it=>it.size&&it.el.dataset.fish!=="Oyster").map(it=>{ // oysters stay put
    const ok=region(it.el.dataset.zone,it.x,it.y), crawl=it.el.dataset.fish==="Crayfish";
    it.el.classList.add("swim");
    return {it,ok,hx:it.x,hy:it.y,vx:0,vy:0,t:null,wait:Math.random()*2,speed:crawl?6:12+Math.random()*14,img:it.el.querySelector("img")};
  });

  function randomPoint(f,fromX,fromY){
    for(let i=0;i<40;i++){
      const x=fromX+(Math.random()-.5)*220, y=fromY+(Math.random()-.5)*220;
      if(f.ok(x,y)&&clear(f.ok,fromX,fromY,x,y))return [x,y];
    }
    return null;
  }
  let running=false,last=0;
  function start(){
    for(const f of fish){
      // a few start positions are on the wooden dock: move those into the water
      if(f.ok(f.it.x,f.it.y))continue;
      for(let i=0;i<60;i++){const x=f.hx+(Math.random()-.5)*300,y=f.hy+(Math.random()-.5)*300;
        if(f.ok(x,y)){f.it.x=x;f.it.y=y;place(f.it);break}}
    }
  }
  function stop(){for(const f of fish){f.it.x=f.hx;f.it.y=f.hy;f.vx=f.vy=0;f.t=null;f.img.style.scale="";place(f.it)}}

  function tick(now){
    requestAnimationFrame(tick);
    const dt=Math.min(.05,(now-last)/1000);last=now;
    const on=!document.body.classList.contains("noswim");
    if(on!==running){running=on;on?start():stop()}
    if(!on||document.body.classList.contains("nofish")||document.body.classList.contains("playing"))return;
    for(const f of fish){
      const {it}=f;
      if(it.el.matches(".on,:hover,:focus-visible,.off"))continue; // hold still so it can be tapped
      if(f.wait>0){f.wait-=dt;continue}
      if(!f.t&&!(f.t=randomPoint(f,it.x,it.y))){f.wait=1;continue}
      const dx=f.t[0]-it.x,dy=f.t[1]-it.y,d=Math.hypot(dx,dy);
      if(d<4){f.t=null;f.wait=Math.random()<.3?.5+Math.random()*1.5:0;continue}
      const ease=Math.min(1,dt*2), sp=f.speed*Math.min(1,.3+d/40);
      f.vx+=(dx/d*sp-f.vx)*ease; f.vy+=(dy/d*sp-f.vy)*ease;
      const nx=it.x+f.vx*dt, ny=it.y+f.vy*dt;
      if(f.ok(nx,ny)){it.x=nx;it.y=ny;place(it)}else{f.t=null;f.vx=f.vy=0}
      if(Math.abs(f.vx)>2)f.img.style.scale=f.vx<0?"-1 1":"1 1"; // pictures face right
    }
  }
  requestAnimationFrame(t=>{last=t;tick(t)});
}
