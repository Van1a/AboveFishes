/* JavaScript copy of ReplicatedStorage.Shared.FishingRoll. Shark sightings are left out. */
export const canFish=(rod,minRange)=>rod.range>=minRange;

/* fish: [{name,tier,predator}], weights: {name: weight} of the zone, mods: {rare,predator} */
export function chances(fish,weights,rod,minRange=0,mods={}){
  if(!canFish(rod,minRange))return [];
  const list=[];let total=0;
  for(const f of fish){
    const w=weights[f.name]||0;
    if(w<=0||f.tier>rod.maxTier)continue;
    let p=w*rod.luck**(f.tier-1);
    if(f.tier>=3)p*=mods.rare??1;
    if(f.predator)p*=mods.predator??1;
    if(p>0){list.push({name:f.name,p});total+=p}
  }
  return total>0?list.map(e=>({name:e.name,p:e.p/total})):[];
}
export function pick(list,roll){
  let sum=0;
  for(const e of list){sum+=e.p;if(roll<sum)return e.name}
  return list.length?list[list.length-1].name:null;
}
export const biteSeconds=(bite,lure,roll)=>(bite.minSeconds+(bite.maxSeconds-bite.minSeconds)*roll)/Math.max(lure,.01);
export const safeHalfWidth=(reel,power)=>Math.min(reel.safeHalfWidth+reel.safeHalfWidthPerPower*Math.max(power-1,0),reel.safeHalfWidthMax);
export const reelSeconds=(reel,fish,power)=>fish.reelSeconds/Math.max(power,.01)**reel.powerTimeExponent;
export const pullScale=(reel,fish,power)=>(reel.tierStrength[fish.tier-1]??reel.tierStrength.at(-1))/Math.max(power,.01);
