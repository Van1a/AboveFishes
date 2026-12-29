/* Fish Index: every fish by rarity, with a detail page for each. */
import * as R from "./rules.js?v=20";

export function startDex({MAP,fishList,RODS,PLAY,SPECIAL,showZone,snap}){
  const $=s=>document.querySelector(s), ZONES=MAP.zones;
  const RARITY=MAP.rarities, COLOR=MAP.tierColors;
  const all=[...fishList,...SPECIAL.map(f=>({...f,special:true}))];
  // rarest last; within a rarity cheapest first, unknown ones at the end
  all.sort((a,b)=>a.tier-b.tier||(a.coins??Infinity)-(b.coins??Infinity));
  const no=n=>"#"+String(all.findIndex(f=>f.name===n)+1).padStart(2,"0");
  const small=f=>f.image.replace("Fishes/","Fishes/small/");
  const coin='<img class="coin" src="images/icon/coin.png" alt="Tidal Coins">';
  const num=v=>v.toLocaleString("en-US");
  const zonesOf=n=>Object.keys(ZONES).filter(k=>ZONES[k].weights[n]);
  const reaches=(r,k)=>R.canFish(r,PLAY.minRange[k]||0);
  const badge=t=>`<span class="rar" style="--t:${COLOR[t-1]}">${RARITY[t-1]}</span>`;
  const caught=()=>{try{return JSON.parse(localStorage.getItem("fishmap-play")).catches||{}}catch{return {}}};

  document.body.insertAdjacentHTML("beforeend",`
  <div id="dex" role="dialog" aria-modal="true" aria-label="Fish Index" hidden>
    <div class="sheet">
      <header><button id="dexback" aria-label="Back to all fish" hidden><i class="ic ic-back" aria-hidden="true"></i></button>
        <h2>Fish Index</h2><button id="dexclose" aria-label="Close"><i class="ic ic-close" aria-hidden="true"></i></button></header>
      <div id="dexlist">
        <input id="dexfind" type="search" placeholder="Search fish" aria-label="Search fish">
        <div id="dexrar" role="group" aria-label="Rarity"></div>
        <div id="dexgrid"></div>
      </div>
      <div id="dexpage" hidden></div>
    </div>
  </div>`);
  const box=$("#dex"), list=$("#dexlist"), page=$("#dexpage"), back=$("#dexback"), title=box.querySelector("h2"), sheet=box.querySelector(".sheet");
  let pick=0, listScroll=0, current=null;

  function grid(){
    const q=$("#dexfind").value.trim().toLowerCase(), got=caught();
    $("#dexrar").innerHTML=["All",...RARITY].map((r,i)=>`<button aria-pressed="${pick===i}" data-r="${i}" style="--t:${i?COLOR[i-1]:"#fff"}">${r}</button>`).join("");
    $("#dexgrid").innerHTML=RARITY.map((rarity,i)=>{
      const fish=all.filter(f=>f.tier===i+1&&(!pick||pick===i+1)&&f.name.toLowerCase().includes(q));
      return fish.length?`<h3 style="--t:${COLOR[i]}">${rarity}<small>${fish.length}</small></h3><div class="cards">${fish.map(f=>`
        <button class="fishcard" data-fish="${f.name}" style="--t:${COLOR[i]}">
          <em>${no(f.name)}</em>${got[f.name]?'<i class="got" title="Caught in the simulation">✓</i>':""}
          <img src="${small(f)}" alt=""><b>${f.name}</b>
          <small>${f.special?"Unknown":coin+" "+num(f.coins)}</small></button>`).join("")}</div>`:"";
    }).join("")||'<p class="note">No fish found.</p>';
  }

  const basePct=(k,n)=>(ZONES[k].weights[n]/Object.values(ZONES[k].weights).reduce((a,b)=>a+b)*100).toFixed(2)+"%";
  function rodChance(f,k,r){
    if(!reaches(r,k))return "Can't reach";
    if(f.tier>r.maxTier)return "Rod too weak";
    return ((R.chances(fishList,ZONES[k].weights,r,PLAY.minRange[k]).find(e=>e.name===f.name)?.p||0)*100).toFixed(2)+"%";
  }
  function chanceTable(f){
    return zonesOf(f.name).map(k=>{
      const z=ZONES[k];
      const rows=RODS.map(r=>{
        const v=rodChance(f,k,r);
        return `<tr class="${v.endsWith("%")?"":"no"}"><td><img src="${r.image}" alt="">${r.name}</td><td>${v}</td></tr>`;
      }).join("");
      return `<div class="where" style="--c:${z.color}"><div><b><i class="ic ic-zone-${k}" aria-hidden="true"></i>${z.name}</b><span>Base ${basePct(k,f.name)}</span></div>
        <table>${rows}</table><button data-zone-go="${k}">Show on map</button></div>`;
    }).join("");
  }

  function detail(name){
    const f=all.find(x=>x.name===name), i=all.indexOf(f), got=caught()[name]||0;
    if(!current)listScroll=sheet.scrollTop;
    current=name;title.textContent=name;list.hidden=true;page.hidden=false;back.hidden=false;
    const stat=(label,value)=>`<div><span>${label}</span><b>${value}</b></div>`;
    let body;
    if(f.special){
      body=`<div class="facts">${stat("Sells for","Unknown")}${stat("XP","Unknown")}${stat("Reel time","Unknown")}${stat("Catch chance","Unknown")}${stat("Predator","Unknown")}${stat("Found at",f.where)}</div>
        <h4>What you need</h4><ul class="needs">${f.needs.map(n=>`<li>${n}</li>`).join("")}</ul>
        <p class="note">Little is known about this fish so far, so it isn't on the map or in the fishing simulation.</p>`;
    }else{
      const ready=RODS.filter(r=>r.maxTier>=f.tier&&zonesOf(name).some(k=>reaches(r,k)));
      body=`<div class="facts">${stat("Sells for",coin+" "+num(f.coins))}${stat("XP",num(f.xp))}${stat("Reel time",f.reelSeconds+"s")}${stat("Predator",f.predator?"Yes":"No")}${stat("Found at",zonesOf(name).map(k=>ZONES[k].name).join(", "))}${stat("Minimum rod",ready[0].name)}</div>
        ${name==="Oyster"?`<h4>Pearls inside</h4><table class="pearls">${PLAY.pearls.map(p=>`<tr><td><img src="${p.image}" alt="">${p.quality} Pearl</td><td>${p.chance*100}%</td><td>${num(p.coins)}</td></tr>`).join("")}</table>`:""}
        <h4>Where to catch it</h4>${chanceTable(f)}
        <p class="note">Base chance ignores rods. Rod rows include each rod's luck and rarity limit.</p>`;
    }
    page.innerHTML=`<div class="portrait" style="--t:${COLOR[f.tier-1]}"><img src="${f.image}" alt="${name}"></div>
      <p class="tags">${no(name)} ${badge(f.tier)}${got?`<span class="mine">Caught ${got}× in simulation</span>`:""}</p>
      ${body}
      <button class="snapfish" data-snap><i class="ic ic-camera" aria-hidden="true"></i>Save as image</button>
      <div class="step">${[-1,1].map(d=>{const o=all[(i+d+all.length)%all.length];return `<button data-fish="${o.name}">${d<0?"‹ ":""}${o.name}${d>0?" ›":""}</button>`}).join("")}</div>`;
    sheet.scrollTop=0;
  }
  /* the same facts as the page, for the saved picture */
  function picture(name){
    const f=all.find(x=>x.name===name), d={name,no:no(name),rarity:RARITY[f.tier-1],color:COLOR[f.tier-1],image:f.image,zones:[]};
    if(f.special){
      d.facts=[["Sells for","Unknown"],["XP","Unknown"],["Reel time","Unknown"],["Catch chance","Unknown"],["Predator","Unknown"],["Found at",f.where]];
      d.needs=f.needs;return d;
    }
    const ready=RODS.filter(r=>r.maxTier>=f.tier&&zonesOf(name).some(k=>reaches(r,k)));
    d.facts=[["Sells for",num(f.coins)+" Tidal Coins"],["XP",num(f.xp)],["Reel time",f.reelSeconds+"s"],["Predator",f.predator?"Yes":"No"],
      ["Found at",zonesOf(name).map(k=>ZONES[k].name).join(", ")],["Minimum rod",ready[0].name]];
    if(name==="Oyster")d.pearls=PLAY.pearls.map(p=>({name:p.quality+" Pearl",chance:p.chance*100+"%",coins:num(p.coins),image:p.image}));
    d.zones=zonesOf(name).map(k=>({name:ZONES[k].name,color:ZONES[k].color,base:basePct(k,name),rods:RODS.map(r=>[r.name,rodChance(f,k,r)])}));
    return d;
  }
  function showList(){
    current=null;title.textContent="Fish Index";page.hidden=true;list.hidden=false;back.hidden=true;grid();sheet.scrollTop=listScroll;
  }
  function open(name){
    box.hidden=false;document.body.classList.add("playing");listScroll=0;showList();
    if(name)detail(name);
    $("#dexclose").focus({preventScroll:true});
  }
  function close(){if(box.hidden)return;box.hidden=true;document.body.classList.remove("playing")}

  $("#dexbtn").onclick=()=>open();
  $("#dexclose").onclick=close;back.onclick=showList;
  $("#dexfind").oninput=grid;
  box.addEventListener("click",e=>{
    if(e.target===box)return close();
    if(e.target.closest("[data-snap]"))return snap.card(picture(current));
    const r=e.target.closest("[data-r]"), f=e.target.closest("[data-fish]"), go=e.target.closest("[data-zone-go]");
    if(r){pick=+r.dataset.r;grid()}
    else if(f)detail(f.dataset.fish);
    else if(go){close();showZone(go.dataset.zoneGo)}
  });
  addEventListener("keydown",e=>{if(e.key==="Escape")close()});
  return open;
}
