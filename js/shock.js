/* A startled reaction for a fish marker: crouch, jump, shiver, land - with sparks and a "!". */
const calm=matchMedia("(prefers-reduced-motion:reduce)");
const busy=new WeakSet();
const BOLT='<svg viewBox="0 0 10 20" aria-hidden="true"><path d="M6 1 2 9h4l-3 10"/></svg>';

export function shock(pin){
  const body=pin.querySelector("i");
  if(!body||calm.matches||busy.has(pin))return;
  busy.add(pin);
  const h=body.offsetHeight, up=n=>`0 ${-h*n}px`;
  body.animate([
    {translate:"0 0",     scale:"1 1",      rotate:"0deg"},
    {translate:up(-.08),  scale:"1.25 .72", offset:.10},                 // anticipation
    {translate:up(.55),   scale:".8 1.28",  rotate:"-6deg", offset:.28}, // jump
    {translate:up(.62),   scale:"1.05 .97", rotate:"14deg", offset:.38}, // shiver in the air
    {translate:up(.60),   scale:"1 1",      rotate:"-13deg",offset:.46},
    {translate:up(.55),   rotate:"10deg",   offset:.54},
    {translate:up(.45),   rotate:"-7deg",   offset:.60},
    {translate:up(-.05),  scale:"1.22 .78", rotate:"0deg",  offset:.76}, // land
    {translate:up(.10),   scale:".94 1.08", offset:.88},                 // settle
    {translate:"0 0",     scale:"1 1",      rotate:"0deg"}
  ],{duration:750,easing:"ease-out"}).onfinish=()=>busy.delete(pin);
  pin.querySelector("img").animate(
    [{filter:"none"},{filter:"brightness(2.2) saturate(1.6)",offset:.3},{filter:"none",offset:.4},
     {filter:"brightness(2) saturate(1.6)",offset:.5},{filter:"none"}],{duration:600});

  const fx=document.createElement("div");fx.className="zap";
  fx.innerHTML=BOLT.repeat(5)+'<b>!</b><em></em>';
  pin.append(fx);
  fx.querySelectorAll("svg").forEach((s,i)=>{
    const a=[-140,-90,-40,35,145][i], r=a*Math.PI/180, d=h*.62;
    const at=k=>`translate(${Math.cos(r)*d*k}px,${Math.sin(r)*d*k}px) rotate(${a+90}deg)`;
    s.animate([{transform:at(.7)+" scale(.3)",opacity:0},{transform:at(1)+" scale(1.15)",opacity:1,offset:.3},
      {transform:at(1.25)+" scale(1)",opacity:1,offset:.55},{transform:at(1.55)+" scale(.5)",opacity:0}],
      {duration:520,delay:110,fill:"both",easing:"ease-out"});
  });
  fx.querySelector("b").animate([{scale:"0",opacity:0},{scale:"1.5",opacity:1,offset:.25},{scale:"1",opacity:1,offset:.7},{scale:".6",opacity:0}],
    {duration:620,delay:120,fill:"both"});
  fx.querySelector("em").animate([{scale:".8",opacity:.9},{scale:"2",opacity:0}],{duration:450,delay:80,fill:"both",easing:"ease-out"});
  setTimeout(()=>fx.remove(),800);
}
