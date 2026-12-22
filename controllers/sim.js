import Sim from '../models/Sim.js';
import {normalizeCharacter} from '../services/characterProfile.js';
import {domains,traitNames} from '../models/domain.js';
import {inferProfile,normalizeProfile} from '../services/gameEngine.js';
import {clean,fail,id} from '../middleware/helpers.js';
export async function owned(req){
 const sim=await Sim.findOne({_id:id(req.params.id),owner:req.userId});
 if(!sim) fail(404,'Sim not found');return sim;
}
function allowed(body){
 const out={};
 for(const k of ['name','age','backstory','activeDomains','skills','marketValue','financialCushionMonths','traits','politics','faith','biggestFear','baseline']) if(body[k]!==undefined) out[k]=body[k];
 return out;
}
export async function create(req,res){
 const fields=allowed(req.body);
 fields.backstory=clean(fields.backstory,12000);
 if(fields.name) fields.name=clean(fields.name,100);else delete fields.name;
 if(fields.age===undefined||fields.age===null||fields.age==='') delete fields.age;
 if(fields.age!==undefined&&(!Number.isInteger(fields.age)||fields.age<0||fields.age>120)) fail(400,'Valid age required');
 const inferred=await inferProfile(fields.backstory,{name:fields.name,age:fields.age});
 const merged={...inferred,...fields,traits:{...inferred.traits,...fields.traits},politics:{...inferred.politics,...fields.politics},faith:{...inferred.faith,...fields.faith},baseline:{...inferred.baseline,...fields.baseline}};
 const sim=await Sim.create({...allowed(merged),...normalizeCharacter(merged),...normalizeProfile(merged),owner:req.userId});
 res.status(201).json(sim);
}
export async function list(req,res){res.json(await Sim.find({owner:req.userId}).sort({createdAt:-1}));}
export async function get(req,res){const sim=await owned(req);if(req.query.populate!=='false') await sim.populate('relationships.sim','name age');res.json(sim);}
export async function update(req,res){
 const sim=await owned(req),fields=allowed(req.body);
 if(sim.lifeStatus==='deceased') fail(409,'A deceased character’s profile is read-only.');
 if(fields.name!==undefined) fields.name=clean(fields.name,100);
 if(fields.backstory!==undefined) fields.backstory=clean(fields.backstory,12000);
 if(fields.activeDomains||fields.baseline){
 const profile=normalizeProfile({activeDomains:fields.activeDomains||sim.activeDomains,baseline:fields.baseline||sim.baseline});
 fields.activeDomains=profile.activeDomains;fields.baseline=profile.baseline;
 sim.meters={...profile.baseline,...Object.fromEntries(Object.entries(sim.meters).filter(([k])=>Object.keys(profile.baseline).includes(k)))};sim.markModified('meters');
 }
 for(const k of ['traits','politics','faith']) if(fields[k]) fields[k]={...sim.get(k)?.toObject?.(),...fields[k]};
 sim.set(fields);await sim.save();res.json(sim);
}
export async function remove(req,res){
 const sim=await owned(req);await Sim.updateMany({owner:req.userId},{$pull:{relationships:{sim:sim._id}}});await sim.deleteOne();res.status(204).end();
}
export async function relationship(req,res){
 const sim=await owned(req),target=await Sim.findOne({_id:id(req.body.simId),owner:req.userId});
 if(sim.lifeStatus==='deceased'||target?.lifeStatus==='deceased') fail(409,'Relationships cannot be changed for a deceased character.');
 if(!target||String(target._id)===String(sim._id)) fail(400,'Invalid relationship target');
 sim.relationships=sim.relationships.filter(r=>String(r.sim)!==String(target._id));
 sim.relationships.push({sim:target._id,type:req.body.type,closeness:req.body.closeness??5});
 await sim.save();res.json(sim);
}
