/** `mr-mime` → `Mr Mime` */
export const displayName = (slug: string): string =>
	slug.split('-').filter(Boolean).map(word => word[0].toUpperCase() + word.slice(1)).join(' ')

/** 6 → `#006` */
export const pokedexNumber = (id: number): string => `#${String(id).padStart(3, '0')}`
