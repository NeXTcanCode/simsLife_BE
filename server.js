import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import {connectDB} from './config/db.js';
import auth from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import simRoutes from './routes/sim.js';
import eventRoutes from './routes/event.js';
dotenv.config({path:fileURLToPath(new URL('./.env',import.meta.url))});
process.env.MONGO_URI ||= process.env.MONGODB_URI;
const app=express();
app.use(helmet(),cors({origin:(process.env.CLIENT_ORIGIN||'http://localhost:5173').split(',')}),express.json({limit:'64kb'}),morgan('dev'));
app.use('/api',rateLimit({windowMs:60000,limit:100}));
app.get('/api/health',(req,res)=>res.json({ok:true}));
app.use('/api/auth',authRoutes);app.use('/api/sims',auth,simRoutes);app.use('/api/events',auth,eventRoutes);
app.use((err,req,res,next)=>{
 const status=err.status|| (err.code===11000?409:err.name==='ValidationError'||err.name==='CastError'?400:500);
 if(status>=500) console.error(err.message);
 res.status(status).json({error:status===500?'Internal server error':err.code===11000?'Account already exists':err.message});
});
if(!process.env.JWT_SECRET||!process.env.MONGO_URI) {console.error('Set JWT_SECRET and MONGO_URI (or MONGODB_URI) in backend/.env');process.exit(1);}
connectDB().then(()=>app.listen(process.env.PORT||5000,()=>console.log('SimLife API listening'))).catch(e=>{console.error(e.message);process.exit(1);});
