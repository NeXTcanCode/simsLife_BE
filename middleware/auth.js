import jwt from 'jsonwebtoken';
export default function auth(req,res,next){
  try{
    const token=req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if(!token) throw Error();
    req.userId=jwt.verify(token,process.env.JWT_SECRET).sub;
    next();
  }catch{res.status(401).json({error:'Authentication required'});}
}
