import { Router } from 'express'
import {
	setUserQueue,
	buildTrackQueue,
	createQueue,
	queueStore,
} from '../qer/queue'
import { cleanUpProcess } from '../qer/playbackHandler'
import { requireAuth } from '../lib/auth'

export const queueRouter = Router()

queueRouter.post('/create', requireAuth, async (req, res) => {
	try {
		const queue = await createQueue(req.api)
		const queueTracks = buildTrackQueue(queue)
		res.status(200).json({ userId: req.profile.id, tracks: queueTracks })
	} catch (error) {
		console.error('Error creating queue:', error)
		res.status(500).json({ error: 'Failed to create queue' })
	}
})

queueRouter.post('/delete', requireAuth, (req, res) => {
	const deleted = queueStore.delete(req.profile.id)
	cleanUpProcess(req.profile.id)
	res.json({ deleted })
})

queueRouter.post('/:id/set-user-queue', requireAuth, async (req, res) => {
	const queueId = req.params.id!
	const { trackIds } = req.body

	if (
		!Array.isArray(trackIds) ||
		trackIds.length > 50 ||
		trackIds.some((t) => typeof t !== 'string')
	) {
		res.status(400).json({ error: 'Invalid track IDs format' })
		return
	}

	try {
		const userId = req.profile.id
		const tracks = trackIds.length ? await req.api.tracks.get(trackIds) : []
		const now = Date.now()
		const updatedQueue = setUserQueue(
			queueId,
			userId,
			tracks.map((t) => ({
				duration_ms: t.duration_ms,
				spotifyId: t.id,
				uri: t.uri,
				artists: t.artists,
				name: t.name,
				added: now,
			})),
		)
		const queueTracks = buildTrackQueue(updatedQueue)

		res.status(200).json({ userId, tracks: queueTracks })
	} catch (error) {
		console.error('Error setting user queue:', error)
		res.status(500).json({ error: 'Failed to set user queue' })
	}
})

queueRouter.get('/:id', (req, res) => {
	const { id: queueId } = req.params
	const queue = queueStore.get(queueId)

	if (!queue) {
		res.status(404).json({ error: 'Queue not found' })
		return
	}

	const queueTracks = buildTrackQueue(queue)
	res.status(200).json({ userId: queueId, tracks: queueTracks })
})

export default queueRouter
