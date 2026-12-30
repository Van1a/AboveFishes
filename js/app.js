/* All content lives in /api/*.json - edit those files, not this one. */
import {startSwimming} from "./swim.js?v=9";
import {shock} from "./shock.js?v=19";
import {startSnap} from "./snap.js?v=26";
import {startDex} from "./dex.js?v=23";
import {startPlay} from "./play.js?v=23";

const load=async n=>{const r=await fetch(`api/${n}.json`,{cache:"no-cache"});if(!r.ok)throw new Error(`api/${n}.json: ${r.status}`);return r.json()};
let MAP,fishList,RODS,PLAY,SPECIAL;
try{[MAP,fishList,RODS,PLAY,SPECIAL]=await Promise.all(["map","fish","rods","play","special"].map(load))}
catch(e){document.body.insertAdjacentHTML("beforeend",'<p class="error">Could not load the map data. Please refresh.</p>');throw e}

const ZONES=MAP.zones, AREAS=MAP.areas, REC=MAP.recommendations, TIER=["",...MAP.tierColors], RARITY=["",...MAP.rarities];
const FISH=Object.fromEntries(fishList.map(f=>[f.name,f]));
const chance=(k,n)=>(100*ZONES[k].weights[n]/Object.values(ZONES[k].weights).reduce((a,b)=>a+b)).toFixed(2)+"%";
const src=n=>FISH[n].image;
const thumb=n=>src(n).replace("Fishes/","Fishes/small/");
// a zone is locked for rods whose range is shorter than its minRange
const reaches=(r,k)=>r.range>=(PLAY.minRange[k]||0);
const rodsFor=(tier,zones)=>RODS.filter(r=>r.maxTier>=tier&&zones.some(k=>reaches(r,k)));
const rodText=(tier,k)=>{const list=rodsFor(tier,[k]);return list.length===RODS.length?"Any rod":list[0].name+(list.length>1?" or better":" only")};

const isWide=()=>matchMedia("(min-width:720px),(orientation:landscape) and (max-height:500px)").matches;
const $=s=>document.querySelector(s), view=$("#view"), world=$("#world"), svg=$("svg"), pins=$("#pins"), card=$("#card");
const NS="http://www.w3.org/2000/svg", items=[];
let offTiers=new Set();try{offTiers=new Set(JSON.parse(localStorage.getItem("fishmap-tiers-off"))||[])}catch{}
const shown=n=>!offTiers.has(FISH[n].tier);
let s=1,x=0,y=0,min=.2,max=6,anim=0,selected=null;

function shape(tag,key,attrs){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);
  e.setAttribute("class","area "+key);e.style.setProperty("--c",ZONES[key].color);e.dataset.zone=key;svg.append(e)}
function chip(k,[px,py],i){
  const b=document.createElement("button");b.className="zone";b.innerHTML=`<i class="ic ic-zone-${k}" aria-hidden="true"></i><span>${ZONES[k].name}</span>`;b.dataset.zone=k;b.style.setProperty("--c",ZONES[k].color);
  if(i!==undefined)b.dataset.area=i;pins.append(b);items.push({el:b,x:px,y:py});
}
shape("polygon","lake",{points:MAP.lakeOutline});
AREAS.forEach((a,i)=>shape("polygon",a.zone,{points:a.points,"data-area":i}));
AREAS.forEach((a,i)=>chip(a.zone,a.label,i));
/* cut other zones out of the lake and pier shapes, so only the hovered zone lights up */
function cutOut(key,holes){
  const old=svg.querySelector("polygon.area."+key), path=document.createElementNS(NS,"path");
  for(const {name,value} of old.attributes)if(name!=="points")path.setAttribute(name,value);
  path.setAttribute("d",[old.getAttribute("points"),...holes].map(p=>"M"+p+"Z").join(""));
  path.setAttribute("fill-rule","evenodd");old.replaceWith(path);
}
const isPier=a=>a.zone==="pier", shallow=AREAS.filter(a=>a.zone==="shallow");
const corners=a=>a.points.split(" ").map(c=>c.split(",").map(Number));
const pierBox=corners(AREAS.find(isPier));
// a shallow patch is "on the dock" when the middle of its corners falls inside the pier shape
const onDock=a=>{const q=corners(a),[x,y]=[0,1].map(d=>q.reduce((t,c)=>t+c[d],0)/q.length);
  return pierBox.reduce((inside,[a1,b1],i)=>{const [a2,b2]=pierBox[(i+1)%pierBox.length];
    return (b1>y)!==(b2>y)&&x<(a2-a1)*(y-b1)/(b2-b1)+a1?!inside:inside},false)};
cutOut("lake",AREAS.filter(a=>!(a.zone==="shallow"&&onDock(a))).map(a=>a.points));
cutOut("pier",shallow.filter(onDock).map(a=>a.points));
// a hole reaching past the shore would be filled by evenodd, so keep the lake highlight inside its outline
const shore=document.createElementNS(NS,"clipPath"), edge=document.createElementNS(NS,"polygon");
shore.id="shore";edge.setAttribute("points",MAP.lakeOutline);shore.append(edge);svg.prepend(shore);
svg.querySelector(".area.lake").setAttribute("clip-path","url(#shore)");
chip("lake",ZONES.lake.label);
for(const [k,z] of Object.entries(ZONES)) for(const {fish:name,x:px,y:py} of z.spots){
  const b=document.createElement("button");b.className="pin "+k;b.dataset.fish=name;b.dataset.zone=k;b.style.setProperty("--t",TIER[FISH[name].tier]);
  b.setAttribute("aria-label",name+", "+ZONES[k].name);
  b.innerHTML=`<i><img src="${thumb(name)}" alt="" draggable="false"></i><span>${name}</span>`;
  b.style.setProperty("--delay",(items.length*12)+"ms");
  pins.append(b);items.push({el:b,x:px,y:py,size:ZONES[k].pinSize});
}

/* recommended spots: a marker each, plus a line to where you cast (or the whole area lit up) */
function arrow([x1,y1],[x2,y2]){
  const g=document.createElementNS(NS,"g"),a=Math.atan2(y2-y1,x2-x1);
  const at=(back,side)=>(x2-back*Math.cos(a)-side*Math.sin(a))+","+(y2-back*Math.sin(a)+side*Math.cos(a));
  const d=`M${x1},${y1}L${at(14,0)}`;
  g.setAttribute("class","route");
  g.innerHTML=`<path class="under" d="${d}"/><path class="dash" d="${d}"/><polygon points="${at(0,0)} ${at(22,11)} ${at(22,-11)}"/>`;
  svg.append(g);return g;
}
const spots=new Map();let hoverRec=null;
for(const spot of REC.spots){
  const b=document.createElement("button");b.className="rec";b.dataset.rec="";b.dataset.zone=spot.zone;b.setAttribute("aria-label",spot.title);
  b.innerHTML=`<i class="ring"></i><span class="badge"><img src="images/Spots/avatar.webp" alt="" draggable="false">${spot===REC.spots[0]?'<i class="ic ic-star" aria-hidden="true"></i>':""}</span><small>${spot.label}</small>`;pins.append(b);
  items.push({el:b,x:spot.x,y:spot.y,rec:true,to:spot.to});
  spots.set(b,{...spot,route:spot.to&&arrow([spot.x,spot.y],spot.to)});
  b.addEventListener("focus",()=>{if(b.matches(":focus-visible")){hoverRec=b;routes()}});
  b.addEventListener("blur",()=>{if(hoverRec===b){hoverRec=null;routes()}});
}
function routes(){
  const lit=new Set();
  for(const [b,spot] of spots){
    const on=b===hoverRec||b.classList.contains("on");
    spot.route?.classList.toggle("show",on);
    if(on&&!spot.to)lit.add(spot.zone);
  }
  svg.querySelectorAll(".area").forEach(a=>a.classList.toggle("spot",lit.has(a.dataset.zone)));
}
const photo=document.createElement("dialog");photo.id="photo";
photo.innerHTML='<img alt=""><button aria-label="Close"><i class="ic ic-close" aria-hidden="true"></i></button>';
photo.onclick=()=>photo.close();document.body.append(photo);

function draw(){
  const W=innerWidth,H=innerHeight;
  x=Math.min(W/2,Math.max(W/2-MAP.width*s,x)); y=Math.min(H/2,Math.max(H/2-MAP.height*s,y));
  world.style.transform=`translate(${x}px,${y}px) scale(${s})`;
  pins.classList.toggle("far",s<.8);pins.classList.toggle("mid",s<1.5);
  for(const it of items){
    it.el.style.transform=`translate(${x+it.x*s}px,${y+it.y*s}px)`;
    const small=Math.min(W,H)<600;
    if(it.rec) it.el.style.setProperty("--w",(small?Math.max(20,Math.min(34,30*s)):Math.max(34,Math.min(48,40*s)))+"px");
    if(it.size) it.el.style.setProperty("--d",Math.max(small?11:13,Math.min(small?58:92,it.size*s*(small?.85:1)))+"px");
  }
}
const clamp=v=>Math.min(max,Math.max(min,v));
function zoomAt(ns,cx,cy){ns=clamp(ns);x=cx-(cx-x)*ns/s;y=cy-(cy-y)*ns/s;s=ns;draw()}
function stop(){cancelAnimationFrame(anim)}
function fly(ns,nx,ny){stop();const a=[s,x,y],t0=performance.now();
  (function step(t){const p=Math.min(1,Math.max(0,(t-t0)/450)),e=1-(1-p)**3;
    s=a[0]+(ns-a[0])*e;x=a[1]+(nx-a[1])*e;y=a[2]+(ny-a[2])*e;draw();if(p<1)anim=requestAnimationFrame(step)})(t0)}
function frame([bx,by,w,h],animate=true){
  const open=card.classList.contains("open"),wide=isWide();
  const W=innerWidth-(open&&wide?340:0), H=innerHeight*(open&&!wide?.44:1);
  const ns=clamp(Math.min(W/w,H/h)*.92);
  const nx=W/2-(bx+w/2)*ns, ny=H/2-(by+h/2)*ns;
  animate?fly(ns,nx,ny):(s=ns,x=nx,y=ny,draw());
}
const HOME=[30,0,MAP.width-130,MAP.height];
function fit(){min=Math.min(innerWidth/1345,innerHeight/MAP.height)*.75;frame(HOME,false)}

function focusZone(k,i){
  if(k==="lake")return frame(ZONES.lake.focus);
  const box=p=>{const q=p.split(" ").map(c=>c.split(",").map(Number)),X=q.map(c=>c[0]),Y=q.map(c=>c[1]);
    return[Math.min(...X),Math.min(...Y),Math.max(...X)-Math.min(...X),Math.max(...Y)-Math.min(...Y)]};
  // no particular area asked for: take the one nearest the screen centre
  const d=([a,b,w,h])=>Math.hypot(x+(a+w/2)*s-innerWidth/2,y+(b+h/2)*s-innerHeight/2);
  const [a,b,w,h]=i!==undefined?box(AREAS[i].points):AREAS.filter(z=>z.zone===k).map(z=>box(z.points)).sort((p,q)=>d(p)-d(q))[0];
  frame([a-14,b-24,w+28,h+48]);
}
let zone=null;
const h2=card.querySelector("h2"), body=$("#body"), back=$("#back");
function panel(open){card.classList.toggle("open",open);document.body.classList.toggle("panel",open)}
let hoverZone=null,openZone=null,chosen=null;
function spotlight(){
  const k=chosen?null:hoverZone||openZone;
  document.querySelectorAll(".pin").forEach(p=>{p.classList.toggle("lit",p.dataset.zone===k);p.classList.toggle("faded",!!k&&p.dataset.zone!==k)});
  document.querySelectorAll(".zone").forEach(z=>{z.classList.toggle("hot",z.dataset.zone===k);z.classList.toggle("cool",!!k&&z.dataset.zone!==k)});
}
view.addEventListener("pointerover",e=>{if(e.pointerType!=="mouse"||P.size)return;
  const k=e.target.closest("[data-zone]")?.dataset.zone||null;if(k!==hoverZone){hoverZone=k;spotlight()}
  const r=e.target.closest(".rec");if(r!==hoverRec){hoverRec=r;routes()}});
view.addEventListener("pointerover",e=>{const pin=e.pointerType==="mouse"&&!P.size&&e.target.closest(".pin");
  if(pin&&!pin.contains(e.relatedTarget))shock(pin)});
view.addEventListener("pointerleave",()=>{hoverZone=hoverRec=null;spotlight();routes()});
function mark(name,k){
  chosen=name||null;openZone=name?null:k||null;spotlight();
  document.querySelectorAll(".rec").forEach(r=>r.classList.remove("on"));routes();
  document.querySelectorAll(".pin").forEach(p=>{p.classList.toggle("on",p.dataset.fish===name);p.classList.toggle("dim",!!name&&p.dataset.fish!==name)});
  document.querySelectorAll(".area").forEach(a=>a.classList.toggle("on",a.dataset.zone===k));
}
function close(){selected=zone=null;mark();panel(false)}
function showZone(k,move=true,area){
  zone=k;selected=null;mark(null,k);panel(true);back.hidden=true;h2.textContent=ZONES[k].name;
  body.innerHTML=Object.keys(ZONES[k].weights).filter(shown).sort((a,b)=>ZONES[k].weights[b]-ZONES[k].weights[a]).map(n=>{const {coins:coin,tier,xp}=FISH[n];
    return `<button class="row" data-pick="${n}"><img src="${thumb(n)}" alt=""><span><b>${n}</b><small>${RARITY[tier]} · <img class="coin" src="images/icon/coin.png" alt="Tidal Coins"> ${coin.toLocaleString("en-US")} · ${xp} XP</small><small class="rod">${rodText(tier,k)}</small></span><em>${chance(k,n)}</em></button>`}).join("")
    +(Object.keys(ZONES[k].weights).some(shown)?"":'<p class="note">No fish here match the rarity filter.</p>')
    +'<p class="note">Base chances: all rarities eligible, rod luck 1, no modifiers.</p>';
  body.scrollTop=0;if(move)focusZone(k,area);
}
function showRec(el){
  const spot=spots.get(el);
  showZone(spot.zone,false);h2.textContent=spot.title;el.classList.add("on");routes();
  const row=body.querySelector(`[data-pick="${REC.featured}"]`);if(row){row.classList.add("star");body.prepend(row)}
  body.insertAdjacentHTML("afterbegin",`<p class="about">${spot.text}</p>`
    +(spot.needs.length?`<p class="needs"><b>You need</b>${spot.needs.map(n=>`<span>${n}</span>`).join("")}</p>`:"")
    +`<button class="shotbtn" data-photo="${spot.image}" aria-label="Enlarge the position picture"><img src="${spot.image}" alt="Where to stand: ${spot.title}"></button>`
    +`<h3>Fish in ${ZONES[spot.zone].name}</h3>`);
  if(spot.zone==="pier")body.querySelector(".note").insertAdjacentHTML("beforebegin",'<button class="go" data-go="shallow">See Shallow zone fish</button>');
  // fit the marker and what it points at into the space the panel leaves
  const pts=[[spot.x,spot.y],...(spot.to?[spot.to]:AREAS.filter(a=>a.zone===spot.zone).flatMap(a=>a.points.split(" ").map(c=>c.split(",").map(Number))))];
  const X=pts.map(p=>p[0]),Y=pts.map(p=>p[1]),w=Math.max(360,Math.max(...X)-Math.min(...X)+120),h=Math.max(300,Math.max(...Y)-Math.min(...Y)+120);
  frame([(Math.min(...X)+Math.max(...X)-w)/2,(Math.min(...Y)+Math.max(...Y)-h)/2,w,h]);
}
function select(name){
  selected=name;mark(name,zone);panel(true);back.hidden=!zone;h2.textContent=name;
  const {coins:coin,tier,xp,reelSeconds:reel,predator:pred}=FISH[name];
  body.innerHTML=`<img class="hero" src="${src(name)}" alt="${name}">
  <button class="dexlink" data-dex="${name}">Open in Fish Index</button>
  <p class="meta"><span class="tier" style="--t:${TIER[tier]}">${RARITY[tier]}</span>${pred?"Predator":"Non-Predator"}</p>
  <div class="stats"><div><img class="coin" src="images/icon/coin.png" alt=""><b>${coin.toLocaleString("en-US")}</b>Tidal Coins</div><div><i class="ic ic-star" aria-hidden="true"></i><b>${xp}</b>XP</div><div><i class="ic ic-timer" aria-hidden="true"></i><b>${reel}s</b>Reel time</div></div>`
  +Object.keys(ZONES).filter(k=>ZONES[k].weights[name]).map(k=>`<button class="chance" data-go="${k}" style="--c:${ZONES[k].color}"><span>${ZONES[k].name}<b>${chance(k,name)}</b></span><i><i style="display:block;width:${parseFloat(chance(k,name))}%"></i></i></button>`).join("")
  +`<h3><i class="ic ic-rod" aria-hidden="true"></i>Rods that can catch it</h3>`+rodsFor(tier,Object.keys(ZONES).filter(k=>ZONES[k].weights[name])).map(r=>`<div class="rodcard">
<img src="${r.image}" alt="${r.name}">
<div class="rodhead"><b>${r.name}</b><span class="price">${r.price}</span></div>
<dl><div><dt>Lure</dt><dd>${r.lure.toFixed(1)}x</dd></div><div><dt>Luck</dt><dd>${r.luck.toFixed(1)}x</dd></div><div><dt>Power</dt><dd>${r.power.toFixed(1)}x</dd></div><div><dt>Range</dt><dd>${r.range}<small> st</small></dd></div></dl>
<p><span>Up to ${RARITY[r.maxTier]} fish</span><span>${r.requires?"Requires "+r.requires:"No requirement"}</span></p>
</div>`).join("")
  +(Object.keys(ZONES).some(k=>ZONES[k].weights[name]&&!reaches(RODS[0],k))?`<p class="note">${RODS[0].name} can't fish in ${Object.keys(ZONES).filter(k=>!reaches(RODS[0],k)).map(k=>ZONES[k].name).join(" or ")}.</p>`:"")
  +'<p class="note">Base chances: all rarities eligible, rod luck 1, no modifiers.</p>';
  body.scrollTop=0;
}
body.addEventListener("click",e=>{const p=e.target.closest("[data-pick]"),g=e.target.closest("[data-go]"),d=e.target.closest("[data-dex]"),f=e.target.closest("[data-photo]");
  if(f){photo.firstChild.src=f.dataset.photo;photo.showModal()}else if(d)openDex(d.dataset.dex);else if(p)select(p.dataset.pick);else if(g)showZone(g.dataset.go)});
back.onclick=()=>showZone(zone,false);
function tap(el){
  const t=el&&el.closest("[data-zone]");
  if(!t)return close();
  if("rec" in t.dataset) showRec(t);
  else if(t.dataset.fish){
    zone=t.dataset.zone;select(t.dataset.fish);shock(t);
    const it=items.find(i=>i.el===t),ns=clamp(Math.max(s,1.5)),wide=isWide();
    fly(ns,(innerWidth-(wide?340:0))/2-it.x*ns,innerHeight*(wide?.5:.24)-it.y*ns);
  } else showZone(t.dataset.zone,true,t.dataset.area);
}

/* drag, pinch, inertia, double-tap */
const P=new Map();let down=null,moved=false,vx=0,vy=0,last=0,lastTap=0;
view.addEventListener("pointerdown",e=>{
  if(e.button>0)return;stop();view.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);
  if(P.size===1){down={t:e.target,x:e.clientX,y:e.clientY};moved=false;vx=vy=0}else moved=true;
  view.classList.add("drag");
});
view.addEventListener("pointermove",e=>{
  const o=P.get(e.pointerId);if(!o)return;const n=[e.clientX,e.clientY];
  if(P.size===1){
    if(!moved&&Math.hypot(n[0]-down.x,n[1]-down.y)<8)return;
    moved=true;vx=n[0]-o[0];vy=n[1]-o[1];last=e.timeStamp;x+=vx;y+=vy;P.set(e.pointerId,n);draw();
  } else {
    const other=[...P].find(([id])=>id!==e.pointerId)[1];
    const d0=Math.hypot(o[0]-other[0],o[1]-other[1]),d1=Math.hypot(n[0]-other[0],n[1]-other[1]);
    x+=(n[0]-o[0])/2;y+=(n[1]-o[1])/2;P.set(e.pointerId,n);
    zoomAt(s*d1/(d0||1),(n[0]+other[0])/2,(n[1]+other[1])/2);
  }
});
function up(e){
  if(!P.delete(e.pointerId)||P.size)return;view.classList.remove("drag");
  if(e.type==="pointercancel")return;
  if(!moved){
    const onTarget=down.t.closest("[data-zone]");
    if(!onTarget&&e.timeStamp-lastTap<300){const ns=clamp(s*1.9);fly(ns,e.clientX-(e.clientX-x)*ns/s,e.clientY-(e.clientY-y)*ns/s)}
    else tap(down.t);
    lastTap=e.timeStamp;
  } else if(e.timeStamp-last<80){
    (function glide(){vx*=.92;vy*=.92;x+=vx;y+=vy;draw();if(Math.hypot(vx,vy)>.5)anim=requestAnimationFrame(glide)})();
  }
}
view.addEventListener("pointerup",up);view.addEventListener("pointercancel",up);
view.addEventListener("wheel",e=>{e.preventDefault();stop();zoomAt(s*Math.exp(-e.deltaY*(e.deltaMode?.05:.0016)),e.clientX,e.clientY)},{passive:false});
view.addEventListener("click",e=>{if(e.detail===0)tap(e.target)});   // keyboard
view.addEventListener("scroll",()=>{view.scrollTop=view.scrollLeft=0});
const step=f=>{const ns=clamp(s*f),W=innerWidth/2,H=innerHeight/2;fly(ns,W-(W-x)*ns/s,H-(H-y)*ns/s)};
$("#in").onclick=()=>step(1.6);$("#out").onclick=()=>step(1/1.6);
$("#home").onclick=()=>{close();frame(HOME)};$("#close").onclick=close;
addEventListener("keydown",e=>{if(e.key==="Escape"&&!photo.open)close();if(e.key==="+"||e.key==="=")step(1.4);if(e.key==="-")step(1/1.4)});
const menu=$("#filter"),fbtn=$("#fbtn");
function toggleMenu(open){menu.classList.toggle("open",open);fbtn.setAttribute("aria-expanded",open)}
fbtn.onclick=()=>toggleMenu(!menu.classList.contains("open"));
let hidden={};try{hidden=JSON.parse(localStorage.getItem("fishmap-layers"))||{}}catch{}
menu.querySelectorAll("input").forEach(c=>{
  const k=c.dataset.layer, apply=()=>document.body.classList.toggle("no"+k,!c.checked);
  c.checked=!hidden[k];apply();
  c.onchange=()=>{apply();hidden[k]=!c.checked;try{localStorage.setItem("fishmap-layers",JSON.stringify(hidden))}catch{}};
});
addEventListener("pointerdown",e=>{if(!e.target.closest("#filter,#fbtn"))toggleMenu(false)},true);
addEventListener("keydown",e=>{if(e.key==="Escape")toggleMenu(false)});
function applyTiers(){
  document.querySelectorAll(".pin").forEach(p=>p.classList.toggle("off",!shown(p.dataset.fish)));
}
$("#tiers").append(...MAP.tierColors.map((color,i)=>{
  const tier=i+1,b=document.createElement("button");b.textContent=RARITY[tier];b.style.setProperty("--t",color);
  b.setAttribute("aria-pressed",!offTiers.has(tier));
  b.onclick=()=>{
    offTiers.has(tier)?offTiers.delete(tier):offTiers.add(tier);
    b.setAttribute("aria-pressed",!offTiers.has(tier));applyTiers();
    try{localStorage.setItem("fishmap-tiers-off",JSON.stringify([...offTiers]))}catch{}
    if(card.classList.contains("open")){
      if(selected&&!shown(selected))close();
      else if(!selected&&zone){const rec=document.querySelector(".rec.on");rec?showRec(rec):showZone(zone,false)}
    }
  };
  return b;
}));
applyTiers();
startSwimming(MAP,items,it=>{it.el.style.transform=`translate(${x+it.x*s}px,${y+it.y*s}px)`});
startPlay(MAP,fishList,RODS);
const snap=startSnap({MAP,items});
$("#snapbtn").onclick=()=>snap.map();
const openDex=startDex({MAP,fishList,RODS,PLAY,SPECIAL,showZone,snap});
let lastW=innerWidth;
addEventListener("resize",()=>{if(innerWidth!==lastW){lastW=innerWidth;fit()}else draw()});
fit();
