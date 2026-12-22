import mongoose from 'mongoose';
const {Schema}=mongoose;
const reaction=new Schema({sim:{type:Schema.Types.ObjectId,ref:'Sim'},domain:String,meterDeltas:Schema.Types.Mixed,before:Schema.Types.Mixed,after:Schema.Types.Mixed,narrative:String,profileUpdate:{summary:String,fear:String},personalityChange:{before:Schema.Types.Mixed,after:Schema.Types.Mixed,reason:String},offerIntervention:Boolean,interventionChoices:[String],interventionChoice:String,interventionOutcome:String},{_id:false});
const schema=new Schema({owner:{type:Schema.Types.ObjectId,ref:'User',required:true},eventText:{type:String,required:true},originalEventText:String,scope:{type:String,enum:['global','personal'],default:'global'},targetSim:{type:Schema.Types.ObjectId,ref:'Sim'},deceasedSimIds:[{type:Schema.Types.ObjectId,ref:'Sim'}],deletedAt:{type:Date,default:null},turnNumber:Number,isRandomEvent:Boolean,reactions:[reaction],pendingEvents:[String]},{timestamps:true});
schema.index({owner:1,createdAt:-1});
export default mongoose.model('EventLog',schema);
