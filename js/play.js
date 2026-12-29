/* Mini games: fishing and pearl opening. Just for fun, nothing here affects the real game. */
import * as R from "./rules.js?v=10";

const TIER=["#c3cfdd","#5fd38d","#4aa8ff","#c084fc","#ffc23d"];
const calm=matchMedia("(prefers-reduced-motion:reduce)");
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t;
const buzz=p=>{try{navigator.vibrate?.(p)}catch{}};

export async function startPlay(MAP,fishList,RODS){
  const res=await fetch("api/play.json",{cache:"no-cache"});if(!res.ok)return;
  const CFG=await res.json(), $=s=>document.querySelector(s);
  const FISH=Object.fromEntries(fishList.map(f=>[f.name,f]));
  const thumb=n=>FISH[n].image.replace("Fishes/","Fishes/small/");
  const coin='<img class="coin" src="images/icon/coin.png" alt="Tidal Coins">';
  const num=n=>n.toLocaleString("en-US");
  const fresh=()=>({catches:{},coins:0,xp:0,pearls:{},pearlCoins:0,streak:0,best:0,rod:0,zone:"lake"});
  let save=fresh();try{Object.assign(save,JSON.parse(localStorage.getItem("fishmap-play")))}catch{}
  const store=()=>{try{localStorage.setItem("fishmap-play",JSON.stringify(save))}catch{}};

  const sheet=(id,title,body)=>`
  <div class="game" id="${id}" role="dialog" aria-modal="true" aria-label="${title}" hidden>
    <div class="sheet">
      <header><h2>${title}</h2><button class="x" aria-label="Close"><i class="ic ic-close" aria-hidden="true"></i></button></header>
      ${body}
      <button class="reset">Reset my results</button>
    </div>
  </div>`;
  document.body.insertAdjacentHTML("beforeend",
  sheet("fishing","Fishing",`
      <p class="about"><b>This is a simulation.</b> It uses the game's real catch formula and fish data to simulate fishing. Bite and reel timing are estimates, and nothing here affects your game.</p>
      <div class="cols"><div>
      <div id="rods" role="radiogroup" aria-label="Rod"></div>
      <div id="zones" role="radiogroup" aria-label="Zone"></div>
      <div id="scene">
        <div id="water"><i></i><i></i></div>
        <div id="shadow"><img alt=""></div>
        <img id="rodimg" alt="">
        <svg id="line" aria-hidden="true"><path/></svg>
        <div id="bobber"></div>
        <b id="bang" hidden>!</b>
        <img id="leap" alt="" hidden>
        <div id="result" hidden></div>
      </div>
      </div><div>
      <p id="msg" aria-live="polite"></p>
      <div id="meter"><div class="bar"><i id="safe"></i><i id="mark"></i></div><div class="prog"><i id="prog"></i></div></div>
      <button id="act" class="big">Cast</button>
      <p class="totals" id="ftotals"></p>
      <div class="bookhead"><span>Fish collection</span><b id="found"></b></div>
      <div id="book"></div>
      <details><summary>Catch odds with this rod</summary><div id="odds"></div></details>
      </div></div>`)+
  sheet("pearls","Pearl opening",`
      <p class="about"><b>This is a simulation.</b> It uses the game's real pearl chances and sell prices to simulate opening oysters. Nothing here affects your game.</p>
      <div class="cols"><div>
      <div id="clam">
        <div class="rays" hidden></div>
        <button id="oyster" aria-label="Pry the oyster open">
          <svg viewBox="0 0 220 180" aria-hidden="true">
            <ellipse cx="110" cy="164" rx="86" ry="9" fill="#0006"/>
            <g class="glow"><ellipse cx="110" cy="106" rx="88" ry="12"/></g>
            <g class="base"><path fill="#5f3ea8" d="M18 108L44 148 78 162 144 162 180 146 202 108 160 100 60 100Z"/><path fill="#7b55c9" d="M18 108L60 120 160 120 202 108 180 146 144 132 78 132 44 148Z"/><path fill="#f7a072" d="M40 108L70 98 150 98 180 108 152 120 68 120Z"/></g>
            <image class="pearl" x="86" y="70" width="48" height="48"/>
            <g class="lid"><path fill="#7b55c9" d="M18 108L30 76 62 50 108 40 156 50 192 76 202 108 160 100 60 100Z"/><path fill="#9470de" d="M62 50L108 40 156 50 140 72 80 74Z"/><path fill="#6a47b8" d="M18 108L30 76 80 74 60 100ZM202 108L192 76 140 72 160 100Z"/></g>
          </svg>
        </button>
        <div id="taps"><i></i><i></i><i></i></div>
      </div>
      </div><div>
      <p id="got" aria-live="polite">Tap the oyster to pry it open</p>
      <button id="open" class="big">Pry open</button>
      <p class="totals" id="ototals"></p>
      <div id="tally"></div>
      </div></div>`));

  /* ---------- shared effects ---------- */
  function burst(host,x,y,color,n){
    if(calm.matches)return;
    for(let i=0;i<n;i++){
      const p=document.createElement("i");p.className="bit";
      p.style.cssText=`left:${x}px;top:${y}px;background:${i%3?color:"#fff"}`;
      host.append(p);
      const a=Math.random()*Math.PI*2,d=30+Math.random()*90;
      p.animate([{transform:"translate(0,0) rotate(0)",opacity:1},
        {transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d*.7+50}px) rotate(${Math.random()*540}deg)`,opacity:0}],
        {duration:700+Math.random()*600,easing:"cubic-bezier(.15,.7,.4,1)",fill:"forwards"}).onfinish=()=>p.remove();
    }
  }

  /* ---------- fishing ---------- */
  const scene=$("#scene"),act=$("#act"),meter=$("#meter"),bobber=$("#bobber"),shadow=$("#shadow"),
        leap=$("#leap"),result=$("#result"),bang=$("#bang"),line=$("#line path"),rodimg=$("#rodimg");
  let state="idle",t=0,wait=0,raf=0,last=0,holding=false,g=null,lockUntil=0,W=340,rw=180;
  let tip={x:150,y:40};
  const HX=12,HY=118,GRIP=[.03,.42],LIFT=-28;
  const tipAt=deg=>{const a=deg*Math.PI/180, r=rod(), h=rodimg.naturalWidth?rw*rodimg.naturalHeight/rodimg.naturalWidth:rw/3,
    dx=rw*(r.tip[0]-GRIP[0]), dy=h*(r.tip[1]-GRIP[1]);
    return{x:HX+dx*Math.cos(a)-dy*Math.sin(a), y:HY+dx*Math.sin(a)+dy*Math.cos(a)}};
  const placeRod=()=>{const h=rodimg.naturalWidth?rw*rodimg.naturalHeight/rodimg.naturalWidth:rw/3;
    rodimg.style.cssText=`width:${rw}px;left:${HX-rw*GRIP[0]}px;top:${HY-h*GRIP[1]}px`;tip=tipAt(LIFT)};
  rodimg.onload=placeRod;
  const rod=()=>RODS[save.rod]||RODS[0], zone=()=>MAP.zones[save.zone]?save.zone:"lake";
  const odds=()=>R.chances(fishList,MAP.zones[zone()].weights,rod(),CFG.minRange[zone()]);
  const msg=html=>$("#msg").innerHTML=html;

  function measure(){
    W=scene.clientWidth||W;
    rw=Math.min(190,W*.54);placeRod();
  }
  function choices(){
    $("#rods").innerHTML=RODS.map((r,i)=>`<button role="radio" aria-checked="${i===save.rod}" data-i="${i}" ${R.canFish(r,CFG.minRange[zone()])?"":'disabled title="Can\'t reach this zone"'}><img src="${r.image}" alt=""><span>${R.canFish(r,CFG.minRange[zone()])?"":"🔒 "}${r.name.replace(" Rod","")}</span></button>`).join("");
    $("#zones").innerHTML=Object.entries(MAP.zones).map(([k,z])=>`<button role="radio" aria-checked="${k===zone()}" data-k="${k}">${z.name}</button>`).join("");
    rodimg.src=rod().image;placeRod();
    const list=odds().sort((a,b)=>b.p-a.p);
    $("#odds").innerHTML=list.map(e=>`<div><img src="${thumb(e.name)}" alt=""><span>${e.name}</span><b>${(e.p*100).toFixed(2)}%</b></div>`).join("")||"<p>This rod can't reach that zone.</p>";
  }
  function totals(){
    const n=Object.values(save.catches).reduce((a,b)=>a+b,0);
    $("#ftotals").innerHTML=`Caught <b>${num(n)}</b> · ${coin} <b>${num(save.coins)}</b> · <b>${num(save.xp)}</b> XP · Streak <b>${save.streak}</b> (best ${save.best})`;
    const sorted=[...fishList].sort((a,b)=>a.tier-b.tier||a.coins-b.coins);
    $("#found").textContent=`${fishList.filter(f=>save.catches[f.name]).length} / ${fishList.length}`;
    $("#book").innerHTML=sorted.map(f=>{const c=save.catches[f.name];
      return `<div class="${c?"got":""}" style="--t:${TIER[f.tier-1]}" title="${c?f.name:"Not caught yet"}"><img src="${thumb(f.name)}" alt="${c?f.name:"Unknown fish"}">${c?`<small>${c}</small>`:""}</div>`}).join("");
  }
  function setState(s){
    state=s;t=0;
    const busy=!["idle","result"].includes(s);
    $("#rods").classList.toggle("off",busy);$("#zones").classList.toggle("off",busy);
    scene.dataset.state=s;meter.classList.toggle("on",s==="reeling");
    bang.hidden=s!=="bite";leap.hidden=s!=="landing";result.hidden=s!=="result";
    act.textContent={idle:"Cast",casting:"Casting…",waiting:"Cancel",bite:"HOOK!",reeling:"Hold to reel",landing:"…",result:"Cast again"}[s];
    act.classList.toggle("hot",s==="bite");
    act.disabled=s==="casting"||s==="landing"||(!busy&&!odds().length);
  }
  function idle(text){holding=false;g=null;setState("idle");msg(text||"Pick a rod and a zone, then cast.")}
  function lose(text){save.streak=0;store();totals();idle(text)}
  function cast(){
    const name=R.pick(odds(),Math.random());if(!name)return;
    g={f:FISH[name]};wait=R.biteSeconds(CFG.bite,rod().lure,Math.random());
    shadow.firstChild.src=thumb(name);
    shadow.style.setProperty("--s",.7+g.f.tier*.14);
    setState("casting");msg("Casting…");
  }
  function hook(){
    const f=g.f,p=rod().power;
    Object.assign(g,{pos:.4,vel:0,done:.3,clock:0,centre:.5,goal:.5,turn:0,
      half:R.safeHalfWidth(CFG.reel,p),pull:R.pullScale(CFG.reel,f,p),
      need:Math.max(CFG.reel.minSeconds,R.reelSeconds(CFG.reel,f,p))});
    buzz(30);setState("reeling");msg("Hooked! Hold to move right, let go to drift left.");
    $("#safe").style.width=g.half*200+"%";
  }
  function land(){
    const f=g.f,isNew=!save.catches[f.name],c=TIER[f.tier-1];
    save.catches[f.name]=(save.catches[f.name]||0)+1;save.coins+=f.coins;save.xp+=f.xp;
    save.streak++;save.best=Math.max(save.best,save.streak);store();
    leap.src=f.image;holding=false;setState("landing");msg("Got it!");
    burst(scene,W*.64,120,"#bfeaff",18);buzz([40,60,40]);
  }
  function reveal(){
    const f=g.f,c=TIER[f.tier-1],isNew=save.catches[f.name]===1;
    setState("result");lockUntil=performance.now()+700;
    result.style.setProperty("--t",c);
    result.innerHTML=`<div class="rays"></div>${isNew?'<em class="new">NEW!</em>':""}<img src="${f.image}" alt="${f.name}">
      <b>${f.name}</b><span class="stars" >${"★".repeat(f.tier)}${"☆".repeat(5-f.tier)} ${MAP.rarities[f.tier-1]}</span>
      <span>${coin} ${num(f.coins)} · ${f.xp} XP</span>`;
    msg(save.streak>1?`${save.streak} catches in a row!`:"Nice catch!");
    burst(scene,W/2,80,c,12+f.tier*10);totals();
  }

  function draw(now){
    raf=requestAnimationFrame(draw);
    const dt=clamp((now-last)/1000,0,.05);last=now;t+=dt;
    const rest={x:W*.72,y:132+Math.sin(now/450)*2.5};
    let b={...rest},sag=26,fx=W+60,fy=178,show=0;
    if(state==="idle"||state==="result"){b={x:tip.x+Math.sin(now/600)*4,y:tip.y+42};sag=0}
    else if(state==="casting"){
      const k=clamp(t/.8,0,1);
      b={x:lerp(tip.x,rest.x,k),y:lerp(tip.y+42,rest.y,k)-Math.sin(k*Math.PI)*80};sag=lerp(0,26,k);
      if(k>=1){setState("waiting");msg("Waiting for a bite… watch the float.");burst(scene,rest.x,rest.y,"#bfeaff",8)}
    }else if(state==="waiting"){
      const k=clamp(t/wait,0,1);                       // a shadow creeps up, then nibbles
      fx=lerp(W+60,rest.x+26,k*k*(3-2*k));fy=178+Math.sin(now/300)*5;show=clamp(k*1.6,0,.75);
      if(k>.6&&k<.95)b.y+=Math.max(0,Math.sin(t*9))*4;
      if(k>=1){setState("bite");msg("<strong>It's biting! Tap HOOK!</strong>");buzz([80,40,80]);burst(scene,rest.x,rest.y,"#fff",12)}
    }else if(state==="bite"){
      b.y+=12+Math.sin(t*30)*4;sag=4;fx=rest.x+14+Math.sin(t*25)*5;fy=168;show=.85;
      if(t>CFG.bite.hookSeconds)lose("Too slow, it swam off. Cast again!");
    }else if(state==="reeling"){
      g.clock+=dt;g.turn-=dt;
      if(g.turn<=0){g.goal=clamp(.5+(Math.random()-.5)*.6,g.half,1-g.half);g.turn=1.2+Math.random()*1.4/g.pull}
      g.centre+=clamp(g.goal-g.centre,-1,1)*Math.min(1,dt*1.6*g.pull);
      g.vel+=((holding?.5:-.42)-g.vel)*Math.min(1,dt*7);
      g.pos+=g.vel*dt;if(g.pos<0||g.pos>1){g.pos=clamp(g.pos,0,1);g.vel=0}
      const inside=Math.abs(g.pos-g.centre)<=g.half;
      if(inside)g.done+=dt/g.need;
      else if(g.clock>1)g.done-=dt/(g.need*2.2);        // one second of grace at the start
      $("#safe").style.left=(g.centre-g.half)*100+"%";$("#mark").style.left=g.pos*100+"%";
      meter.classList.toggle("in",inside);$("#prog").style.width=clamp(g.done,0,1)*100+"%";
      const tug=Math.sin(now/90)*3*g.pull;
      b={x:lerp(rest.x+30,rest.x-50,clamp(g.done,0,1))+tug*2,y:rest.y+8+tug};sag=holding?1:8;
      fx=b.x+12;fy=170+Math.sin(now/160)*7;show=.9;
      if(g.done>=1)land();
      else if(g.done<=0)lose("The line went slack. It got away!");
    }else if(state==="landing"){
      const k=clamp(t/1,0,1);
      b={x:lerp(W*.64,tip.x+30,k),y:132-Math.sin(k*Math.PI)*100};sag=0;
      leap.style.transform=`translate(${b.x-55}px,${b.y-20}px) rotate(${lerp(-40,30,k)+Math.sin(t*22)*9}deg)`;
      if(k>=1)reveal();
    }
    const bend=state==="reeling"?-3-Math.sin(now/90)*1.5:state==="bite"?-4:0;
    rodimg.style.rotate=(LIFT-bend)+"deg";tip=tipAt(LIFT-bend);
    bobber.style.transform=`translate(${b.x-9}px,${b.y-9}px)`;
    bang.style.transform=`translate(${b.x-12}px,${b.y-62}px)`;
    shadow.style.transform=`translate(${fx-40}px,${fy-24}px)`;shadow.style.opacity=show;
    line.setAttribute("d",`M${tip.x} ${tip.y}Q${(tip.x+b.x)/2} ${(tip.y+b.y)/2+sag} ${b.x} ${b.y-6}`);
  }

  function press(){
    if(state==="bite")return hook();
    if(state==="reeling")holding=true;
  }
  act.addEventListener("pointerdown",e=>{if(state==="bite"||state==="reeling"){press();act.setPointerCapture(e.pointerId)}});
  scene.addEventListener("pointerdown",e=>{if(state==="bite"||state==="reeling"){press();scene.setPointerCapture(e.pointerId)}});
  for(const el of[act,scene]){
    for(const type of["pointerup","pointercancel","lostpointercapture"])el.addEventListener(type,()=>holding=false);
    el.addEventListener("contextmenu",e=>e.preventDefault());
  }
  act.addEventListener("click",()=>{
    if(performance.now()<lockUntil)return;
    if(state==="idle"||state==="result")cast();
    else if(state==="waiting")idle();
    else if(state==="bite")hook();              // keyboard
  });
  addEventListener("keydown",e=>{if(e.code==="Space"&&(state==="bite"||state==="reeling")){e.preventDefault();if(!e.repeat)press()}});
  addEventListener("keyup",e=>{if(e.code==="Space")holding=false});
  $("#rods").addEventListener("click",e=>{const b=e.target.closest("button");if(b){save.rod=+b.dataset.i;store();choices();idle()}});
  $("#zones").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
    save.zone=b.dataset.k;let note="";
    if(!R.canFish(rod(),CFG.minRange[zone()])){           // swap to the first rod that reaches
      const old=rod().name;save.rod=RODS.findIndex(r=>R.canFish(r,CFG.minRange[zone()]));
      note=`${old} can't reach ${MAP.zones[zone()].name}. Switched to ${rod().name}.`;
    }
    store();choices();idle(note)});
  addEventListener("resize",()=>{if(!$("#fishing").hidden)measure()});

  /* ---------- pearls ---------- */
  for(const p of CFG.pearls)new Image().src=p.image;
  const clam=$("#clam"),oyster=$("#oyster"),openBtn=$("#open"),rays=clam.querySelector(".rays");
  let pearl=null,taps=0,opened=false,pryLock=0;
  function tally(){
    const n=Object.values(save.pearls).reduce((a,b)=>a+b,0);
    $("#ototals").innerHTML=`Opened <b>${num(n)}</b> · earned <b>${num(save.pearlCoins)}</b> Coins`;
    $("#tally").innerHTML=CFG.pearls.map(p=>{const c=save.pearls[p.id]||0;
      return `<div class="${c?"got":""}" style="--p:${p.color}"><img src="${p.image}" alt=""><span>${p.quality}</span><small>${p.chance*100}% · ${num(p.coins)}</small><b>×${num(c)}</b></div>`}).join("");
  }
  function rollPearl(){
    let roll=Math.random(),sum=0;
    for(const p of CFG.pearls){sum+=p.chance;if(roll<sum)return p}
    return CFG.pearls.at(-1);
  }
  function shut(){
    pearl=null;taps=0;opened=false;clam.className="";rays.hidden=true;
    openBtn.textContent="Pry open";$("#got").textContent="Tap the oyster to pry it open";
  }
  function pry(){
    if(performance.now()<pryLock)return;
    if(opened){shut();pryLock=performance.now()+250;return}
    pearl??=rollPearl();taps++;pryLock=performance.now()+320;
    clam.style.setProperty("--p",pearl.color);
    clam.className="t"+Math.min(taps,2);
    if(!calm.matches)oyster.animate([0,-9,8,-7,6,-3,0].map(a=>({transform:`rotate(${a*(.6+taps*.3)}deg) scale(${1+taps*.02})`})),{duration:300});
    buzz(20*taps);
    if(taps<3){
      $("#got").textContent=taps===1?"Something is in there…":"It's glowing! One more!";
      openBtn.textContent="Pry harder";return;
    }
    opened=true;clam.querySelector(".pearl").setAttribute("href",pearl.image);clam.className="open";
    const rank=CFG.pearls.indexOf(pearl);
    rays.hidden=false;
    save.pearls[pearl.id]=(save.pearls[pearl.id]||0)+1;save.pearlCoins+=pearl.coins;store();tally();
    $("#got").innerHTML=`<b style="color:${pearl.color}">${pearl.quality} Pearl${rank===3?"!!!":rank===2?"!":""}</b><br>${num(pearl.coins)} Coins`;
    burst(clam,clam.clientWidth/2,95,pearl.color,16+rank*22);
    if(rank>=2){const f=document.createElement("i");f.className="flash";clam.append(f);setTimeout(()=>f.remove(),700);buzz([60,50,60,50,120])}
    openBtn.textContent="Open another";pryLock=performance.now()+600;
  }
  oyster.onclick=openBtn.onclick=pry;

  /* ---------- windows ---------- */
  function close(){
    document.querySelectorAll(".game").forEach(d=>d.hidden=true);
    document.body.classList.remove("playing");
    cancelAnimationFrame(raf);raf=0;holding=false;g=null;state="idle";
  }
  function show(id){
    close();$("#"+id).hidden=false;document.body.classList.add("playing");
    if(id==="fishing"){if(!R.canFish(rod(),CFG.minRange[zone()]))save.zone="lake";
      measure();choices();totals();idle();last=performance.now();raf=requestAnimationFrame(draw)}
    else{shut();tally()}
    $("#"+id+" .x").focus({preventScroll:true});
  }
  $("#rodbtn").onclick=()=>show("fishing");$("#pearlbtn").onclick=()=>show("pearls");
  document.querySelectorAll(".game").forEach(d=>{
    d.querySelector(".x").onclick=close;
    d.addEventListener("click",e=>{if(e.target===d)close()});
    d.querySelector(".reset").onclick=()=>{
      if(!confirm("Clear your fish collection, pearls and coins?"))return;
      save=fresh();store();
      if(d.id==="fishing"){choices();totals();idle()}else{shut();tally()}
    };
  });
  addEventListener("keydown",e=>{if(e.key==="Escape")close()});
}
