import { Request, Response } from 'express'
import config from '../lib/config'
import { SpotifyApi, UserProfile } from '@spotify/web-api-ts-sdk'

function getToken(req: Request) {
	if (req.body.access_token) {
		return req.body
	}
	try {
		return JSON.parse(req.cookies.token || '')
	} catch {
		return null
	}
}

/**
 * YOLO
 */
export const apiStore = new Map<string, SpotifyApi>()
const profileCache = new Map<string, { profile: UserProfile; expiresAt: number }>()

const PROFILE_CACHE_TTL = 1000 * 60 * 5

export async function getSpotify(
	req: Request,
	res?: Response,
): Promise<{ api?: SpotifyApi; profile?: UserProfile }> {
	try {
		const token = getToken(req)
		if (!token) return {}
		const api = SpotifyApi.withAccessToken(config.SPOTIFY_CLIENT_ID, token)
		const accessToken = await api.getAccessToken()
		if (!accessToken || !accessToken.access_token) return {}

		const cached = profileCache.get(accessToken.access_token)
		const now = Date.now()
		let profile: UserProfile

		if (cached && cached.expiresAt > now) {
			profile = cached.profile
		} else {
			profile = await api.currentUser.profile()
			if (!profile) return {}
			profileCache.set(accessToken.access_token, {
				profile,
				expiresAt: now + PROFILE_CACHE_TTL,
			})
		}

		apiStore.set(profile.id, api)
		res?.cookie('token', JSON.stringify(accessToken), {
			httpOnly: true,
			sameSite: 'none',
			secure: true,
		})

		return { api, profile }
	} catch (e) {
		console.error(e)
		return {}
	}
}
