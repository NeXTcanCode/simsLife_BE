import mongoose from 'mongoose';
export default mongoose.model('User', new mongoose.Schema({
  username:{type:String,required:true,unique:true,minlength:3,trim:true},
  email:{type:String,required:true,unique:true,lowercase:true,trim:true},
  passwordHash:{type:String,required:true,select:false}
},{timestamps:true}));
