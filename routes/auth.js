import {Router} from 'express';
import {register,login} from '../controllers/auth.js';
import {wrap} from '../middleware/helpers.js';
const r=Router();r.post('/register',wrap(register));r.post('/login',wrap(login));export default r;
