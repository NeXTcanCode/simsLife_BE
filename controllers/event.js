import Sim from '../models/Sim.js';
import EventLog from '../models/EventLog.js';
import {domains} from '../models/domain.js';
import {callGroq} from '../services/groqService.js';
import {candidates,applyReaction} from '../services/gameEngine.js';
import {clean,fail,id} from '../middleware/helpers.js';
const profile=s=>({id:String(s._id),name:s.name,backstory:s.backstory,age:s.age,financialCushionMonths:s.financialCushionMonths,marketValue:s.marketValue,activeDomains:s.activeDomains,traits:s.traits,meters:s.meters,biggestFear:s.biggestFear,politics:s.politics,faith:s.faith,relationships:s.relationships});
export async function submit(req,res){
 const eventText=clean(req.body.eventText,4000);
 const sims=await Sim.find({owner:req.userId}),selected=candidates(eventText,sims);
 if(!selected.length) fail(400,'Create a Sim before starting a chapter.');
 let output={reactions:[]};
 if(selected.length) output=await callGroq('Resolve fictional life event. Return {reactions:[{simId,domain,meterDeltas:{meterName:number},narrative,offerIntervention:boolean,interventionChoices:string[]}]}. Use backstories to assess local and economic events even when no Sim is named. Return one combined reaction per affected Sim, using their exact id as simId. Include changes across all affected active meters in a flat meterDeltas object. Set domain to the primary affected active domain. Only use active domains and their meters. Typical deltas 5-35, severe up to 50. Respect traits. Meter map '+JSON.stringify(domains),{eventText,sims:selected.map(profile)});
 if(!Array.isArray(output.reactions)) fail(502,'The story response could not be resolved. Please try again.');
 const valid=output.reactions.filter(r=>r&&selected.some(s=>String(s._id)===r.simId&&s.activeDomains.includes(r.domain)));
 if(!valid.length) fail(422,'No character impact was resolved. Add more context about who or what this event affects and try again.');
 if(valid.length!==output.reactions.length) fail(502,'The story response contained invalid character reactions. Please try again.');
 const reactions=[],pendingEvents=[],updated=[];
 const seen=new Set();
 for(const r of Array.isArray(output.reactions)?output.reactions:[]){
 const sim=selected.find(s=>String(s._id)===r.simId);
 if(!sim||seen.has(r.simId)||!sim.activeDomains.includes(r.domain)) continue;
 seen.add(r.simId);
 const result=applyReaction(sim,r.meterDeltas);
 await sim.save();updated.push(sim);pendingEvents.push(...result.pending);
 reactions.push({sim:sim._id,domain:r.domain,meterDeltas:result.meterDeltas,before:result.before,after:result.after,narrative:String(r.narrative||'').slice(0,3000),offerIntervention:!!r.offerIntervention,interventionChoices:Array.isArray(r.interventionChoices)?r.interventionChoices.filter(x=>typeof x==='string').slice(0,3):[]});
 }
 const last=await EventLog.findOne({owner:req.userId}).sort({turnNumber:-1});
 const log=await EventLog.create({owner:req.userId,eventText,turnNumber:(last?.turnNumber||0)+1,isRandomEvent:!!req.body.isRandomEvent,reactions,pendingEvents});
 res.status(201).json({log,sims:updated});
}
export async function history(req,res){
 const page=Math.max(1,parseInt(req.query.page)||1),limit=Math.min(50,Math.max(1,parseInt(req.query.limit)||20));
 const logs=await EventLog.find({owner:req.userId,deletedAt:null}).sort({createdAt:-1,_id:-1}).skip((page-1)*limit).limit(limit+1);
 res.json({logs:logs.slice(0,limit),page,hasNext:logs.length>limit});
}
export async function random(req,res){
 const sims=await Sim.find({owner:req.userId});
 if(!sims.length) fail(400,'Create a Sim first');
 let sim;
 if(req.body.simId) sim=sims.find(s=>String(s._id)===id(req.body.simId));
 else {
 const recent=await EventLog.find({owner:req.userId,deletedAt:null}).sort({createdAt:-1}).limit(10);
 const counts=new Map();
 for(const l of recent) for(const r of l.reactions) counts.set(String(r.sim),(counts.get(String(r.sim))||0)+1);
 const pool=sims.flatMap(s=>Array(11-(counts.get(String(s._id))||0)).fill(s));
 sim=pool[Math.floor(Math.random()*pool.length)];
 }
 if(!sim) fail(404,'Sim not found');
 const result=await callGroq('Propose one plausible fictional life event constrained to the character active domains. Return {"eventText":"..."} and mention the character by name.',profile(sim));
 res.json({eventText:clean(result.eventText,4000),simId:sim._id});
}
export async function intervene(req,res){
 const log=await EventLog.findOne({_id:id(req.params.id),owner:req.userId,deletedAt:null});
 if(!log) fail(404,'Event not found');
 const reaction=log.reactions.find(r=>String(r.sim)===id(req.body.simId));
 const choice=clean(req.body.chosenOption,1000);
 if(!reaction?.offerIntervention||reaction.interventionChoice||![...reaction.interventionChoices,'Let them handle it naturally'].includes(choice)) fail(400,'Invalid intervention');
 const sim=await Sim.findOne({_id:reaction.sim,owner:req.userId});
 if(!sim) fail(404,'Sim not found');
 const result=await callGroq('Resolve the chosen fictional intervention. Return {narrative:string,meterDeltas:{meterName:number}} with small changes.',{sim:profile(sim),event:log.originalEventText||log.eventText,choice});
 const resolution=applyReaction(sim,result.meterDeltas);
 reaction.interventionChoice=choice;reaction.interventionOutcome=String(result.narrative||'').slice(0,3000);
 await sim.save();log.pendingEvents.push(...resolution.pending);await log.save();
 res.json({log,sims:[sim]});
}

export async function edit(req,res){
 const eventText=clean(req.body.eventText,4000);
 const log=await EventLog.findOne({_id:id(req.params.id),owner:req.userId,deletedAt:null});
 if(!log) fail(404,'Event not found');
 if(!log.originalEventText) log.originalEventText=log.eventText;
 log.eventText=eventText;
 await log.save();
 res.json({log});
}
export async function remove(req,res){
 const log=await EventLog.findOneAndUpdate(
  {_id:id(req.params.id),owner:req.userId,deletedAt:null},
  {$set:{deletedAt:new Date()}},
  {new:true}
 );
 if(!log) fail(404,'Event not found');
 res.json({id:String(log._id)});
}
