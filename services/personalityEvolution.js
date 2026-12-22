import {traitNames} from '../models/domain.js';

export function evolvePersonality(sim, suggested, reason) {
 const before={},after={};
 const source=sim.traits?.toObject?.()||sim.traits||{};
 for(const key of traitNames){
  const current=Number(source[key]??5);
  const delta=typeof suggested?.[key]==='number'&&Number.isFinite(suggested[key])?Math.max(-1,Math.min(1,Math.round(suggested[key]))):0;
  before[key]=current;
  after[key]=Math.max(1,Math.min(10,current+delta));
 }
 if(!traitNames.some(key=>before[key]!==after[key])) return null;
 sim.traits=after;
 return {before,after,reason:typeof reason==='string'?reason.slice(0,500):'Experience shaped their personality.'};
}
