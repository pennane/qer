import { NonEmptyList } from '../models'

export function isNotEmpty<T>(xs: T[]): xs is NonEmptyList<T> {
	return !!xs.length
}
