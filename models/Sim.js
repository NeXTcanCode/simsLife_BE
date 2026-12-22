import mongoose from 'mongoose';
import {domains,traitNames} from './domain.js';
const {Schema}=mongoose;
const scale={type:Number,min:1,max:10,default:5};
const relation=new Schema({sim:{type:Schema.Types.ObjectId,ref:'Sim',required:true},type:{type:String,enum:['coworker','manager','report','rival','spouse','parent','sibling','friend'],required:true},closeness:{type:Number,min:1,max:10,default:5}},{_id:false});
export default mongoose.model('Sim',new Schema({
  owner:{type:Schema.Types.ObjectId,ref:'User',required:true,index:true},
  name:{type:String,required:true,trim:true,maxlength:100},age:{type:Number,required:true,min:0,max:120},
  lifeStatus:{type:String,enum:['alive','deceased'],default:'alive'},deceasedAt:Date,
  backstory:{type:String,required:true,maxlength:12000},
  activeDomains:{type:[{type:String,enum:Object.keys(domains)}],default:[]},
  skills:[{name:String,level:{type:Number,min:1,max:10}}],
  marketValue:{type:Number,min:1,max:10,default:5},
  financialCushionMonths:{type:Number,min:0,default:3},
  traits:Object.fromEntries(traitNames.map(k=>[k,scale])),
  politics:{alignment:{type:String,enum:['progressive','conservative','centrist','apolitical','unspecified'],default:'unspecified'},engagement:scale},
  faith:{religion:{type:String,default:'unspecified'},devoutness:scale},
  biggestFear:{type:String,default:''},currentSummary:{type:String,maxlength:2000,default:''},currentFear:{type:String,maxlength:500,default:null},relationships:[relation],
  meters:{type:Schema.Types.Mixed,default:{}},baseline:{type:Schema.Types.Mixed,default:{}},
  highStressTurns:{type:Number,default:0}
},{timestamps:true}));
