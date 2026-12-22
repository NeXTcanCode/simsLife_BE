import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import {fail,clean} from '../middleware/helpers.js';
function session(user){
 return {token:jwt.sign({},process.env.JWT_SECRET,{subject:String(user._id),expiresIn:process.env.JWT_EXPIRES_IN||'7d'}),user:{id:user._id,username:user.username,email:user.email}};
}
export async function register(req,res){
 const username=clean(req.body.username,80),email=clean(req.body.email,254).toLowerCase(),password=req.body.password;
 if(username.length<3||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<8||Buffer.byteLength(password)>72) fail(400,'Valid username, email and password (8–72 bytes) required');
 const user=await User.create({username,email,passwordHash:await bcrypt.hash(password,10)});
 res.status(201).json(session(user));
}
export async function login(req,res){
 const email=clean(req.body.email,254).toLowerCase(),password=req.body.password;
 const user=await User.findOne({email}).select('+passwordHash');
 if(!user||typeof password!=='string'||!await bcrypt.compare(password,user.passwordHash)) fail(401,'Invalid credentials');
 res.json(session(user));
}
