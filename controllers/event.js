import Sim from '../models/Sim.js';
import EventLog from '../models/EventLog.js';
import {validateReactions} from '../services/reactionValidation.js';
import {evolvePersonality} from '../services/personalityEvolution.js';
import {domains} from '../models/domain.js';
import {callGroq} from '../services/groqService.js';
import {candidates,applyReaction,livingSims} from '../services/gameEngine.js';
import {clean,fail,id} from '../middleware/helpers.js';
const profile=(s,roster=[])=>({id:String(s._id),name:s.name,backstory:s.backstory,age:s.age,financialCushionMonths:s.financialCushionMonths,marketValue:s.marketValue,activeDomains:s.activeDomains,traits:s.traits,meters:s.meters,biggestFear:s.currentFear??s.biggestFear,currentSummary:s.currentSummary||s.backstory,politics:s.politics,faith:s.faith,relationships:(s.relationships||[]).map(r=>({simId:String(r.sim),name:roster.find(other=>String(other._id)===String(r.sim))?.name||'Unknown',type:r.type,closeness:r.closeness}))});
function updateCurrentProfile(sim,result){
 const summary=typeof result.currentSummary==='string'?result.currentSummary.trim().slice(0,2000):'';
 const fear=typeof result.currentFear==='string'?result.currentFear.trim().slice(0,500):null;
 if(summary) sim.currentSummary=summary;
 if(fear!==null) sim.currentFear=fear;
 return summary||fear!==null?{summary:sim.currentSummary||'',fear:sim.currentFear??sim.biggestFear??''}:undefined;
}
export async function submit(req,res){
 const eventText=clean(req.body.eventText,4000);
 const sims=await Sim.find({owner:req.userId});
 const alive=livingSims(sims);
 const targetId=req.params.simId?id(req.params.simId):null;
 const target=targetId?alive.find(s=>String(s._id)===targetId):null;
 if(targetId&&!target) fail(409,'This character is unavailable for personal updates.');
 const selected=target?[target,...alive.filter(s=>String(s._id)!==targetId&&((target.relationships||[]).some(r=>String(r.sim)===String(s._id))||(s.relationships||[]).some(r=>String(r.sim)===targetId)))].slice(0,8):candidates(eventText,alive);
 if(!selected.length) fail(400,'There are no living Sims available for this chapter.');
 const recent=await EventLog.find({owner:req.userId,deletedAt:null,'reactions.sim':{$in:selected.map(s=>s._id)}}).sort({turnNumber:-1}).limit(80);
 const histories=Object.fromEntries(selected.map(s=>[String(s._id),recent.flatMap(log=>{
  const reaction=log.reactions.find(r=>String(r.sim)===String(s._id));
  return reaction?[{turn:log.turnNumber,event:log.originalEventText||log.eventText,narrative:reaction.narrative,personalityChange:reaction.personalityChange}]:[];
 }).slice(0,6).reverse()]));
 let output={reactions:[]};
 if(selected.length) output=await callGroq('Resolve fictional life event. Return {noImpact:boolean,deceasedSimIds:string[],reactions:[{simId,domain,meterDeltas:{meterName:number},narrative,currentSummary:string,currentFear:string,traitChanges:{traitName:number},personalityReason:string,offerIntervention:boolean,interventionChoices:string[]}]}. Only include a sim ID in deceasedSimIds when the event explicitly states that this character dies. Never infer death from figurative language, danger or the death of another person. A personal update concerns the target first; other listed characters may experience indirect effects. Relationship labels are authoritative only when explicitly recorded in relationships. Never describe two named Sims as siblings, spouses, parents, friends or coworkers unless a recorded relationship connects their IDs with that type. If no connection is recorded, describe only supported public or individual effects. Past generated narratives can contain mistakes and do not establish relationships. Use backstories to assess local and economic events even when no Sim is named. Set noImpact=true and reactions=[] only if no character is affected. For a personal update include the target character’s reaction. Return one combined reaction per affected Sim, using their exact id as simId. Include changes across all affected active meters in a flat meterDeltas object. Set domain to the primary affected active domain. Only use active domains and their meters. Typical deltas 5-35, severe up to 50. Respect traits. For each affected character return currentSummary, a concise present-day account of their circumstances after this event, and currentFear, their current main concern or an empty string if none. Update outdated jobs, wealth, relationships and fears when the story supports it. Never invent achievements or transfer another character’s details. Use each character’s own history to maintain continuity. For significant experiences suggest lasting trait changes of -1, 0, or 1 only when justified, with a brief personalityReason. Omit traitChanges for ordinary events. Meter map '+JSON.stringify(domains),{eventText,scope:target?'personal':'global',targetSimId:targetId,histories,sims:selected.map(s=>profile(s,sims))});
 let checked=validateReactions(output,selected);
 const acceptable=()=>!checked.malformed&&(checked.valid.length>0?(!target||checked.valid.some(r=>r.simId===targetId)):(!target&&output.noImpact===true&&!(output.deceasedSimIds||[]).length));
 if(!acceptable()){
  output=await callGroq('Resolve this fictional event again. Return JSON {noImpact:boolean,deceasedSimIds:[],reactions:[{simId:string,domain:string,meterDeltas:{},narrative:string,currentSummary:string,currentFear:string}]}. Use only supplied IDs and active domains. Include the personal target if provided. For a global event with no supported impact return noImpact:true and empty arrays. Do not invent relationships or facts. Meter map: '+JSON.stringify(domains),{eventText,scope:target?'personal':'global',targetSimId:targetId,histories,sims:selected.map(s=>profile(s,sims))});
  checked=validateReactions(output,selected);
 }
 if(!acceptable()) fail(502,'The story engine could not resolve this event. Please try again.');
 output.reactions=checked.valid;
 const deceasedIds=new Set((Array.isArray(output.deceasedSimIds)?output.deceasedSimIds:[]).filter(value=>selected.some(s=>String(s._id)===value)));
 const reactions=[],pendingEvents=[],updated=[];
 const seen=new Set();
 for(const r of Array.isArray(output.reactions)?output.reactions:[]){
 const sim=selected.find(s=>String(s._id)===r.simId);
 if(!sim||seen.has(r.simId)||!sim.activeDomains.includes(r.domain)) continue;
 seen.add(r.simId);
 if(deceasedIds.has(r.simId)){
  sim.lifeStatus='deceased';sim.deceasedAt=new Date();
  if(typeof r.currentSummary==='string'&&r.currentSummary.trim()) sim.currentSummary=r.currentSummary.trim().slice(0,2000);
  sim.currentFear='';
  await sim.save();updated.push(sim);
  reactions.push({sim:sim._id,domain:r.domain,meterDeltas:{},narrative:String(r.narrative||'Their life has ended.').slice(0,3000),offerIntervention:false,interventionChoices:[]});
  continue;
 }
 const result=applyReaction(sim,r.meterDeltas);
 const personalityChange=evolvePersonality(sim,r.traitChanges,r.personalityReason);
 const profileUpdate=updateCurrentProfile(sim,r);
 await sim.save();updated.push(sim);pendingEvents.push(...result.pending);
 reactions.push({sim:sim._id,domain:r.domain,personalityChange,profileUpdate,meterDeltas:result.meterDeltas,before:result.before,after:result.after,narrative:String(r.narrative||'').slice(0,3000),offerIntervention:!!r.offerIntervention,interventionChoices:Array.isArray(r.interventionChoices)?r.interventionChoices.filter(x=>typeof x==='string').slice(0,3):[]});
 }
 for(const sim of selected) if(deceasedIds.has(String(sim._id))&&!updated.some(s=>String(s._id)===String(sim._id))){
  sim.lifeStatus='deceased';sim.deceasedAt=new Date();await sim.save();updated.push(sim);
 }
 const last=await EventLog.findOne({owner:req.userId}).sort({turnNumber:-1});
 const log=await EventLog.create({owner:req.userId,eventText,scope:target?'personal':'global',targetSim:target?._id,deceasedSimIds:[...deceasedIds],turnNumber:(last?.turnNumber||0)+1,isRandomEvent:!!req.body.isRandomEvent,reactions,pendingEvents});
 res.status(201).json({log,sims:updated});
}
export async function history(req,res){
 const page=Math.max(1,parseInt(req.query.page)||1),limit=Math.min(50,Math.max(1,parseInt(req.query.limit)||20));
 const logs=await EventLog.find({owner:req.userId,deletedAt:null}).sort({createdAt:-1,_id:-1}).skip((page-1)*limit).limit(limit+1);
 res.json({logs:logs.slice(0,limit),page,hasNext:logs.length>limit});
}
export async function random(req,res){
 const sims=(await Sim.find({owner:req.userId})).filter(s=>s.lifeStatus!=='deceased');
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
 const result=await callGroq('Propose one plausible fictional life event constrained to the character active domains. Return {"eventText":"..."} and mention the character by name.',profile(sim,sims));
 res.json({eventText:clean(result.eventText,4000),simId:sim._id});
}
export async function intervene(req,res){
 const log=await EventLog.findOne({_id:id(req.params.id),owner:req.userId,deletedAt:null});
 if(!log) fail(404,'Event not found');
 const reaction=log.reactions.find(r=>String(r.sim)===id(req.body.simId));
 const choice=clean(req.body.chosenOption,1000);
 if(!reaction?.offerIntervention||reaction.interventionChoice||![...reaction.interventionChoices,'Let them handle it naturally'].includes(choice)) fail(400,'Invalid intervention');
 const sim=await Sim.findOne({_id:reaction.sim,owner:req.userId});
 if(!sim||sim.lifeStatus==='deceased') fail(409,'This character cannot make new choices.');
 const result=await callGroq('Resolve the chosen fictional intervention. Return {narrative:string,meterDeltas:{meterName:number},currentSummary:string,currentFear:string} with small changes. Update current circumstances and concerns based on the choice.',{sim:profile(sim),event:log.originalEventText||log.eventText,choice});
 const resolution=applyReaction(sim,result.meterDeltas);
 const profileUpdate=updateCurrentProfile(sim,result);
 if(profileUpdate) reaction.profileUpdate=profileUpdate;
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

export async function timeline(req,res){
 const simId=id(req.params.simId);
 const sim=await Sim.findOne({_id:simId,owner:req.userId});
 if(!sim) fail(404,'Sim not found');
 const page=Math.max(1,parseInt(req.query.page)||1);
 const limit=10;
 const logs=await EventLog.find({owner:req.userId,deletedAt:null,$or:[{'reactions.sim':simId},{targetSim:simId},{deceasedSimIds:simId}]})
  .sort({turnNumber:1,_id:1}).skip((page-1)*limit).limit(limit+1);
 const entries=logs.slice(0,limit).map(log=>({
  _id:log._id,turnNumber:log.turnNumber,eventText:log.eventText,scope:log.scope||'global',createdAt:log.createdAt,
  deceased:log.deceasedSimIds?.some(x=>String(x)===simId)||false,
  reaction:log.reactions.find(r=>String(r.sim)===simId)||null
 }));
 res.json({origin:{name:sim.name,age:sim.age,backstory:sim.backstory,baseline:sim.baseline},entries,page,hasNext:logs.length>limit});
}
