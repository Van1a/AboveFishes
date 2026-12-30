/* Pictures to save or share: one fish's details, or the whole map. Drawn on a canvas, no libraries. */
const FONT="system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
const SITE="van1a.github.io/AboveFishes";
const load=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});

export function startSnap({MAP,items,TIER}){
  document.body.insertAdjacentHTML("beforeend",`
  <div id="snap" role="dialog" aria-modal="true" aria-label="Picture preview" hidden>
    <div class="sheet">
      <header><h2>Preview</h2><button id="snapclose" aria-label="Close"><i class="ic ic-close" aria-hidden="true"></i></button></header>
      <div class="shot"><img id="snapimg" alt=""></div>
      <div class="row2"><button id="snapsave">Save image</button><button id="snapshare" hidden>Share</button></div>
      <p class="note">You can also press and hold the picture to save it.</p>
    </div>
  </div>`);
  const $=s=>document.querySelector(s), box=$("#snap");
  let url=null, file=null;
  const close=()=>{box.hidden=true};
  $("#snapclose").onclick=close;
  box.addEventListener("click",e=>{if(e.target===box)close()});
  addEventListener("keydown",e=>{if(e.key==="Escape"&&!box.hidden){e.stopImmediatePropagation();close()}},true);
  $("#snapsave").onclick=()=>{const a=document.createElement("a");a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove()};
  $("#snapshare").onclick=()=>navigator.share({files:[file],title:"ABOVE Fishing Map"}).catch(()=>{});

  function show(canvas,name){
    canvas.toBlob(blob=>{
      if(url)URL.revokeObjectURL(url);
      url=URL.createObjectURL(blob);file=new File([blob],name,{type:"image/png"});
      $("#snapimg").src=url;$("#snapimg").alt=name;
      $("#snapshare").hidden=!navigator.canShare?.({files:[file]});
      box.hidden=false;$(".shot").scrollTop=0;
    },"image/png");
  }

  /* drawing helpers */
  const rr=(c,x,y,w,h,r,fill,stroke,lw=2)=>{c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h);
    if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}};
  const text=(c,t,x,y,size,color="#fff",weight=700,align="left",max)=>{c.font=`${weight} ${size}px ${FONT}`;c.fillStyle=color;c.textAlign=align;c.textBaseline="middle";c.fillText(t,x,y,max)};
  const fit=(c,img,x,y,w,h)=>{const k=Math.min(w/img.width,h/img.height);c.drawImage(img,x+(w-img.width*k)/2,y+(h-img.height*k)/2,img.width*k,img.height*k)};
  async function brand(c,x,y,h){
    const t=await load("images/metadata/thumbnail.jpg?v=2"), w=h*t.width/t.height;
    c.save();c.beginPath();c.roundRect?c.roundRect(x,y,w,h,18):c.rect(x,y,w,h);c.clip();c.drawImage(t,x,y,w,h);c.restore();
    const tx=x+w+28;
    text(c,"ABOVE Fishing Map",tx,y+h*.42,38,"#fff",900);
    text(c,SITE,tx,y+h*.62,26,"#8fe0ff",700);
  }

  /* ---------- one fish ---------- */
  async function card(d){
    const W=900, c0=document.createElement("canvas");c0.width=W;c0.height=2400;
    const c=c0.getContext("2d");
    c.fillStyle="#0e2036";c.fillRect(0,0,W,c0.height);
    text(c,d.name,40,66,50,"#fff",900);
    text(c,`${d.no}  ·  ${d.rarity.toUpperCase()}`,40,118,26,d.color,800);
    const g=c.createRadialGradient(W/2,350,20,W/2,350,430);g.addColorStop(0,d.color+"55");g.addColorStop(1,"#081629");
    rr(c,40,150,W-80,400,28,g,d.color,3);
    fit(c,await load(d.image),90,175,W-180,350);
    let y=575;
    d.facts.forEach(([label,value],i)=>{const x=40+(i%2)*415, yy=y+Math.floor(i/2)*100;
      rr(c,x,yy,405,88,16,"#081629");text(c,label,x+22,yy+28,21,"#9fb6d1",600);text(c,value,x+22,yy+60,30,"#fff",800,"left",365)});
    y+=Math.ceil(d.facts.length/2)*100+20;
    const heading=t=>{text(c,t,40,y+18,30,"#fff",900);y+=52};
    if(d.needs){heading("What you need");for(const n of d.needs){text(c,"•  "+n,52,y+16,26,"#dbe8f8",600);y+=42}y+=10}
    if(d.pearls){heading("Pearls inside");for(const p of d.pearls){
      fit(c,await load(p.image),42,y+3,30,30);
      text(c,p.name,80,y+19,25,"#fff",700);text(c,p.chance,600,y+19,25,"#fff",800,"right");text(c,p.coins,860,y+19,25,"#ffd978",800,"right");y+=42}y+=14}
    if(d.zones.length){
      heading("Where to catch it");
      for(const z of d.zones){
        rr(c,40,y,W-80,142,18,"#081629");rr(c,40,y,9,142,4,z.color);
        text(c,z.name,72,y+34,30,"#fff",900);text(c,"Base "+z.base,834,y+34,24,"#9fb6d1",600,"right");
        const step=(W-130)/z.rods.length;
        z.rods.forEach(([rod,v],i)=>{const x=72+i*step;
          text(c,rod.replace(" Rod",""),x,y+84,21,"#9fb6d1",600);text(c,v,x,y+114,v.endsWith("%")?28:21,v.endsWith("%")?"#fff":"#6f87a5",800,"left",step-10)});
        y+=156;
      }
    }
    y+=16;await brand(c,40,y,260);y+=300;
    const out=document.createElement("canvas");out.width=W;out.height=y;out.getContext("2d").drawImage(c0,0,0);
    show(out,`AboveFishes ${d.name}.png`);
  }

  /* ---------- the map, with whatever is switched on ---------- */
  async function map(){
    const art=await load("images/map.webp"), K=1.5, W=art.width*K, H=art.height*K, foot=330;
    const cv=document.createElement("canvas");cv.width=W;cv.height=H+foot;
    const c=cv.getContext("2d");
    c.fillStyle="#0e2036";c.fillRect(0,0,W,cv.height);
    c.save();c.scale(K,K);c.drawImage(art,0,0);
    const off=n=>document.body.classList.contains(n);
    if(!off("noarea"))for(const a of MAP.areas){
      c.beginPath();a.points.split(" ").forEach((p,i)=>{const [x,y]=p.split(",").map(Number);i?c.lineTo(x,y):c.moveTo(x,y)});c.closePath();
      c.fillStyle=MAP.zones[a.zone].color;c.globalAlpha=.16;c.fill();c.globalAlpha=.8;c.strokeStyle="#fff";c.lineWidth=1.5;c.stroke();c.globalAlpha=1;
    }
    const pins=items.filter(it=>it.el.matches(".pin")&&!it.el.matches(".off")&&!off("nofish"));
    for(const it of pins){
      const img=await load(it.el.querySelector("img").getAttribute("src")), tier=it.el.style.getPropertyValue("--t")||"#fff";
      c.beginPath();c.arc(it.x,it.y,19,0,7);c.fillStyle="#fff";c.fill();c.lineWidth=2.5;c.strokeStyle=tier;c.stroke();
      fit(c,img,it.x-16,it.y-16,32,32);
    }
    const recs=off("norec")?[]:items.filter(it=>it.rec);
    for(const {x,y,to} of recs.filter(it=>it.to)){
      const a=Math.atan2(to[1]-y,to[0]-x), at=(b,s)=>[to[0]-b*Math.cos(a)-s*Math.sin(a),to[1]-b*Math.sin(a)+s*Math.cos(a)];
      for(const [color,w] of [["#06223f",7],["#ffd45c",4]]){c.beginPath();c.moveTo(x,y);c.lineTo(...at(14,0));c.strokeStyle=color;c.lineWidth=w;c.stroke()}
      c.beginPath();c.moveTo(...at(0,0));c.lineTo(...at(22,11));c.lineTo(...at(22,-11));c.closePath();c.fillStyle="#ffd45c";c.fill();
    }
    for(const it of recs){
      const img=await load(it.el.querySelector("img").getAttribute("src"));
      c.beginPath();c.arc(it.x,it.y,24,0,7);c.fillStyle="#d8f3ff";c.fill();c.save();c.clip();fit(c,img,it.x-24,it.y-24,48,48);c.restore();c.lineWidth=3;c.strokeStyle="#ffbe2e";c.stroke();
      outlined(c,it.el.textContent.trim(),it.x,it.y+38,15);
    }
    if(!off("noarea"))for(const it of items.filter(it=>it.el.matches(".zone"))){
      const k=it.el.dataset.zone;
      outlined(c,it.el.textContent.trim().toUpperCase(),it.x-(k==="pier"?30:0),it.y,19);
    }
    c.restore();
    await brand(c,40,H+30,270);
    MAP.rarities.forEach((r,i)=>{const x=W-260, y=H+60+i*52;
      c.beginPath();c.arc(x,y,13,0,7);c.fillStyle=MAP.tierColors[i];c.fill();text(c,r,x+30,y+1,28,"#fff",700)});
    show(cv,"AboveFishes map.png");
  }
  function outlined(c,t,x,y,size){
    c.font=`900 ${size}px ${FONT}`;c.textAlign="center";c.textBaseline="middle";c.lineJoin="round";
    c.strokeStyle="#06223f";c.lineWidth=4;c.strokeText(t,x,y);c.fillStyle="#fff";c.fillText(t,x,y);
  }
  return {card,map};
}
