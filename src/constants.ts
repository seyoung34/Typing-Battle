import type { PromptTier } from './types'

export const MAX_HP = 100
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? 'http://127.0.0.1:3001'

export const damageByTier: Record<PromptTier, number> = {
  quick: 8,
  combo: 12,
  heavy: 18,
}
