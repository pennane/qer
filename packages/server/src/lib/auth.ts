import { Request, Response, NextFunction } from 'express'
import { SpotifyApi, UserProfile } from '@spotify/web-api-ts-sdk'
import { getSpotify } from '../qer/spotify'

declare global {
	namespace Express {
		interface Request {
			api: SpotifyApi
			profile: UserProfile
		}
	}
}

export async function requireAuth(
	req: Request,
	res: Response,
	next: NextFunction,
) {
	const { api, profile } = await getSpotify(req, res)
	if (!api || !profile) {
		res.status(401).json({ msg: 'moro, kirjaudu sisää' })
		return
	}
	req.api = api
	req.profile = profile
	next()
}
