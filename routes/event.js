import {Router} from 'express';
import * as c from '../controllers/event.js';
import {wrap} from '../middleware/helpers.js';
const r=Router();r.route('/').get(wrap(c.history)).post(wrap(c.submit));r.get('/timeline/:simId',wrap(c.timeline));r.post('/random',wrap(c.random));r.post('/personal/:simId',wrap(c.submit));r.post('/:id/intervene',wrap(c.intervene));r.route('/:id').put(wrap(c.edit)).delete(wrap(c.remove));export default r;
