const PEOPLE = 'mum|mom|mam|mother|sister|wife|girlfriend|partner|daughter|niece|aunt|auntie|grandma|grandmother|nan|cousin|friend|colleague|boss|mother-in-law|sister-in-law'
const GIFT = new RegExp(`\\b(?:gift|present)s?\\b|\\bfor (?:my|a|her|our) (?:best )?(?:${PEOPLE})\\b(?!['’]s)`, 'i')

/** "A present for my sister" is a gift; "for my sister's wedding" is an occasion. */
export const soundsLikeGift = (request: string | undefined) => Boolean(request && GIFT.test(request))
