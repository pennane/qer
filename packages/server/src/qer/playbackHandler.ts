import { buildTrackQueue, popFirstUserTrack, queueStore } from './queue'
import { apiStore } from './spotify'
import { NonEmptyList, QueueUser } from '../models'

const PROCESS_INSPECT_INTERVAL = 10000
const QUEUE_NEXT_TRESHOLD = 10000
const SKIP_TO_NEXT_MS = 1200
const TIME_TO_KEEP_INACTIVE_QUEUE = 1000 * 60 * 60

type Process = { interval: NodeJS.Timeout; scheduledTimeout?: NodeJS.Timeout }
const processStore = new Map<string, Process>()

function createProcess(id: string) {
	console.log(`(${id}) Starting process`)
	const process: Process = {
		interval: setInterval(async () => {
			try {
				if (process.scheduledTimeout) return

				const queue = queueStore.get(id)
				if (!queue) {
					console.log(`(${id}) No queue found`)
					cleanUpProcess(id)
					return
				}

				const api = apiStore.get(id)

				if (!api) {
					console.log(`(${id}) Failed to get sdk`)
					cleanUpProcess(id)
					return
				}

				const queueTracks = buildTrackQueue(queue)

				if (!queueTracks.length) {
					console.log(`(${id}) Track queue is empty. Cleaning up process`)
					cleanUpProcess(id)
					return
				}

				const nextTrack = queueTracks[0]!

				const currentTrack =
					await api.player.getCurrentlyPlayingTrack()

				if (
					!currentTrack ||
					!currentTrack.is_playing ||
					!currentTrack.item
				) {
					console.log(`(${id}) No active playback`)
					return
				}

				const timeToNext = Math.max(
					currentTrack.item.duration_ms -
						(currentTrack.progress_ms ?? 0) -
						SKIP_TO_NEXT_MS,
					0,
				)

				if (timeToNext > QUEUE_NEXT_TRESHOLD) {
					console.log(
						`(${id}) Time to next track (${nextTrack.name}): ${timeToNext} ms (requested by ${nextTrack.userId})`,
					)
					return
				}

				console.log(
					`(${id}) Scheduling next track (${nextTrack.name}) in ${timeToNext} ms (requested by ${nextTrack.userId})`,
				)
				process.scheduledTimeout = setTimeout(async () => {
					try {
						await api.player.startResumePlayback(
							undefined as unknown as string,
							undefined,
							[nextTrack.uri],
						)
						popFirstUserTrack(queue.userId, nextTrack.userId)
						console.log(
							`(${id}) Playing next track (${nextTrack.name}) (requested by ${nextTrack.userId})`,
						)
					} catch (error) {
						console.error(
							`(${id}) Error playing track (${nextTrack.name}):`,
							error,
						)
					} finally {
						process.scheduledTimeout = undefined
					}
				}, timeToNext)
			} catch (error) {
				console.error(`(${id}) Error processing playback:`, error)
			}
		}, PROCESS_INSPECT_INTERVAL),
	}

	processStore.set(id, process)
}

export function cleanUpProcess(id: string) {
	const queue = queueStore.get(id)
	if (queue) {
		queue.users = queue.users.map((user) => ({
			...user,
			accumulatedPlaytime: 0,
		})) as NonEmptyList<QueueUser>
	}
	apiStore.delete(id)
	const process = processStore.get(id)
	if (process) {
		clearInterval(process.interval)
		clearTimeout(process.scheduledTimeout)
	}
	processStore.delete(id)
	console.log(`(${id}) Cleaned up process`)
}

let started = false

export function startPlaybackHandling() {
	if (started) return
	started = true

	setInterval(() => {
		const now = Date.now()
		queueStore.values().forEach((queue) => {
			const queueTracks = buildTrackQueue(queue)
			const process = processStore.get(queue.userId)

			if (!queueTracks.length) {
				cleanUpProcess(queue.userId)
				return
			}

			if (now - queue.updatedAt > TIME_TO_KEEP_INACTIVE_QUEUE) {
				cleanUpProcess(queue.userId)
				return
			}

			if (!process) {
				createProcess(queue.userId)
			}
		})

		processStore.keys().forEach((key) => {
			if (!queueStore.has(key)) {
				cleanUpProcess(key)
			}
		})
	}, PROCESS_INSPECT_INTERVAL)
}
