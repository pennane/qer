import { Router } from 'express'
import { requireAuth } from '../lib/auth'

export const authRouter = Router()

authRouter.post('/accept', requireAuth, (_req, res) => {
	res.sendStatus(200)
})

authRouter.get('/me', requireAuth, (req, res) => {
	res.json(req.profile)
})

export default authRouter
