import { Router } from 'express';
import { createRfq, listRfqs, getRfq, submitBid } from '../services/auctionService.js';

const router = Router();

router.get('/', async (req, res) => res.json(await listRfqs()));
router.post('/', async (req, res) => res.status(201).json(await createRfq(req.body)));
router.get('/:id', async (req, res) => res.json(await getRfq(req.params.id)));
router.post('/:id/bids', async (req, res) => res.status(201).json(await submitBid(req.params.id, req.body)));

export default router;
