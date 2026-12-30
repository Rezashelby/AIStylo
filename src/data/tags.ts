import type { Slot } from '@/types'

/**
 * The tags a brand chooses from.
 *
 * A fixed list, so every brand uses the same word for the same thing. Each id
 * is written the way shoppers ask ("wedding guest", "breathable"), because the
 * stylist and the search compare a request with these words. Avoid ids holding
 * a colour: "black tie" would turn up for every "black dress".
 */
export interface TagGroup {
  id: 'events' | 'style' | 'cut' | 'practical'
  label: string
  /** Enough to describe it; ticking everything would make the tags say nothing. */
  most: number
  required?: boolean
  /** Kinds of product it applies to; all when left out. */
  slots?: Slot[]
  tags: { id: string; label: string }[]
}

const CLOTHES: Slot[] = ['top', 'bottom', 'dress', 'outerwear']
const plain = (...labels: string[]) => labels.map((label) => ({ id: label.toLowerCase(), label }))

export const TAG_GROUPS: TagGroup[] = [
  {
    id: 'events', label: 'Best for', most: 4, required: true,
    tags: [
      ...plain('Everyday', 'Wedding guest', 'Cocktail party', 'Date night'),
      { id: 'gala', label: 'Gala or black tie' },
      ...plain('Job interview', 'Graduation', 'Funeral', 'Family dinner', 'Brunch', 'Festival', 'Beach holiday', 'City trip', 'Long flight'),
    ],
  },
  { id: 'style', label: 'Style', most: 3, required: true, tags: plain('Classic', 'Minimal', 'Elegant', 'Casual', 'Romantic', 'Sporty', 'Edgy', 'Bohemian', 'Statement') },
  {
    id: 'cut', label: 'Cut', most: 3, required: true, slots: CLOTHES,
    tags: [...plain('Fitted', 'Slim', 'Tailored', 'Straight', 'Relaxed', 'Oversized', 'Cropped'), { id: 'fluid', label: 'Flowing' }],
  },
  {
    id: 'practical', label: 'Good to know (optional)', most: 4,
    tags: plain('Warm', 'Breathable', 'Lightweight', 'Layerable', 'Waterproof', 'Crease-resistant', 'Machine washable', 'Pockets', 'Modest', 'Maternity'),
  },
]

export const tagGroupsFor = (slot: Slot) => TAG_GROUPS.filter((g) => !g.slots || g.slots.includes(slot))
