import {domains} from '../models/domain.js';

export function validateReactions(output,selected) {
 if(!output||!Array.isArray(output.reactions)) return {valid:[],malformed:true};
 const valid=[],seen=new Set();
 for(const r of output.reactions){
  if(!r||typeof r!=='object') return {valid:[],malformed:true};
  const sim=selected.find(s=>String(s._id)===String(r.simId));
  if(!sim||seen.has(String(sim._id))) return {valid:[],malformed:true};
  const domain=sim.activeDomains.includes(r.domain)?r.domain:
   sim.activeDomains.find(d=>(domains[d]||[]).some(k=>Object.hasOwn(r.meterDeltas||{},k)||Object.hasOwn(r.meterDeltas?.[d]||{},k)));
  if(!domain||typeof r.narrative!=='string'||!r.narrative.trim()) return {valid:[],malformed:true};
  seen.add(String(sim._id));valid.push({...r,simId:String(sim._id),domain});
 }
 return {valid,malformed:false};
}
