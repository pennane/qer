import dotenv from 'dotenv'
dotenv.config()

function requiredVariable<T extends string>(key: T): [T, string] {
	const value = process.env[key]
	if (!value) throw new Error(`${key} missing from env variables`)
	return [key, value]
}

const requiredVariables = [
	'SPOTIFY_CLIENT_ID',
	'SPOTIFY_SECRET',
	'CORS_CLIENT_URL',
	'PORT',
] as const

export default Object.fromEntries(
	requiredVariables.map(requiredVariable),
) as Record<(typeof requiredVariables)[number], string>
