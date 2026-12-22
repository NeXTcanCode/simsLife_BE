import {Router} from 'express';
import * as c from '../controllers/sim.js';
import {wrap} from '../middleware/helpers.js';
const r=Router();r.route('/').get(wrap(c.list)).post(wrap(c.create));r.route('/:id').get(wrap(c.get)).put(wrap(c.update)).delete(wrap(c.remove));r.post('/:id/relationships',wrap(c.relationship));r.post('/:id/refresh-profile',wrap(c.refreshProfile));export default r;
