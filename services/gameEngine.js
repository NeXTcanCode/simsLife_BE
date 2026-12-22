import {domains,traitNames} from '../models/domain.js';
import {callGroq} from './groqService.js';
export const clamp=(v,min=0,max=100)=>Math.min(max,Math.max(min,v));
export function normalizeProfile(raw={}){
 const activeDomains=[...new Set((Array.isArray(raw.activeDomains)?raw.activeDomains:[]).filter(d=>Object.hasOwn(domains,d)))];
 if(!activeDomains.length) activeDomains.push('growth');
 const baseline={};
 for(const d of activeDomains) for(const k of domains[d]) {const value=raw.baseline?.[k]??raw.baseline?.[d]?.[k];baseline[k]=(typeof value==='number'||typeof value==='string')&&Number.isFinite(Number(value))?clamp(Number(value)):50;}
 return {activeDomains,baseline,meters:{...baseline}};
}
export async function inferProfile(backstory,extra){
 const raw=await callGroq('Infer a fictional character from plain English. Extract name and integer age from the story when available. If absent, invent a plausible name and adult age. Fill missing details consistently. Return name, age, activeDomains (subset of '+Object.keys(domains).join(',')+'), traits ('+traitNames.join(',')+' each 1-10), politics {alignment (progressive/conservative/centrist/apolitical/unspecified only), engagement (number 1-10)}, faith {religion (string), devoutness (number 1-10)}, biggestFear, marketValue (1-10), financialCushionMonths, skills [{name (string),level (number 1-10, never a label)}], baseline (flat meter name to 0-100). Meter map: '+JSON.stringify(domains),{backstory,...extra});
 return raw;
}
export function livingSims(sims){return sims.filter(s=>s.lifeStatus!=='deceased');}
export function candidates(text,sims){
 sims=livingSims(sims);
 // Small rosters can be assessed together, including events without explicit names.
 if(sims.length<=8) return sims;
 const lower=text.toLowerCase();
 const keywords={career:/job|work|office|salary|layoff|promotion|career/i,finance:/rent|price|salary|money|debt|cost|finance/i,health:/health|sick|hospital|illness/i,family:/family|parent|home|housing/i,relationships:/friend|partner|relationship|breakup/i,society:/government|policy|election|society/i,faith:/faith|religion|church|temple/i,growth:/learn|confidence|purpose|growth/i};
 const words=lower.match(/[a-z]{4,}/g)||[];
 const direct=sims.filter(s=>lower.includes(s.name.toLowerCase())||s.activeDomains.some(d=>keywords[d]?.test(text))||words.some(w=>(s.backstory||'').toLowerCase().includes(w)));
 const scores=new Map(direct.map(s=>[String(s._id),10]));
 for(const s of direct) for(const r of s.relationships||[]){
 const key=String(r.sim?._id||r.sim);
 scores.set(key,Math.max(scores.get(key)||0,(r.closeness||5)/10));
 }
 for(const s of sims) for(const r of s.relationships||[]) if(direct.some(d=>String(d._id)===String(r.sim?._id||r.sim))) scores.set(String(s._id),Math.max(scores.get(String(s._id))||0,(r.closeness||5)/10));
 return sims.slice().sort((a,b)=>(scores.get(String(b._id))||0)-(scores.get(String(a._id))||0)).slice(0,8);
}
export function applyReaction(sim,deltas={}){
 const before={...sim.meters},after={...before},applied={};
 for(const d of sim.activeDomains) for(const k of domains[d]){
 const current=Number(before[k]??sim.baseline[k]??50),base=Number(sim.baseline[k]??50);
 const rawDelta=deltas[k]??deltas[d]?.[k];
 const numeric=typeof rawDelta==='number'||(typeof rawDelta==='string'&&rawDelta.trim())?Number(rawDelta):NaN;
 const delta=Number.isFinite(numeric)?clamp(numeric,-50,50):0;
 after[k]=Math.round(clamp(current+(base-current)*0.15+delta));
 if(after[k]!==current) applied[k]=after[k]-current;
 }
 sim.meters=after;sim.markModified?.('meters');
 sim.highStressTurns=after.workStress>=85?(sim.highStressTurns||0)+1:0;
 const pending=[];
 if(sim.highStressTurns===2) pending.push(`${sim.name} faces burnout.`);
 if(after.jobSecurity<=15&&Math.random()<(11-(sim.marketValue||5))/10) pending.push(`${sim.name} faces a layoff.`);
 if(after.motivation<=20&&((after.jobSecurity??100)+(100-(after.workStress??50)))/2<=15) pending.push(`${sim.name} considers quitting.`);
 if(after.motivation>=85&&after.jobSecurity>=75) pending.push(`${sim.name} receives recognition at work.`);
 if(after.familyHarmony<=15) pending.push(`${sim.name} experiences escalating family conflict.`);
 if(after.spiritualFulfillment<=15&&after.moralConflict>=80) pending.push(`${sim.name} experiences a crisis of faith.`);
 const negative=new Set(['workStress','debtStress','parentalStress','loneliness','moralConflict']);
 const values=Object.entries(after).map(([k,v])=>negative.has(k)?100-v:v);
 return {before,after,meterDeltas:applied,pending,wellbeing:values.length?Math.round(values.reduce((a,b)=>a+b,0)/values.length):50};
}
