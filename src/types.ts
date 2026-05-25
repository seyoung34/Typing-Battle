export type PromptTier = 'quick' | 'combo' | 'heavy'
export type Feedback = 'idle' | 'miss'
export type GameStatus = 'waiting' | 'countdown' | 'playing' | 'finished'

export type Prompt = {
  id: string
  text: string
  tier: PromptTier
}

export type Player = {
  hp: number
  nickname: string
  ready: boolean
  socketId: string
}

export type RoomListItem = {
  id: string
  playerCount: number
  players: Pick<Player, 'nickname' | 'ready' | 'socketId'>[]
  status: GameStatus
}

export type GameState = {
  countdown?: number
  id: string
  players: Player[]
  slots: Prompt[]
  status: GameStatus
  usedPromptIds: string[]
  winnerId?: string
}

export type HitEvent = {
  attackerId: string
  damage: number
  defenderId: string
  promptId: string
}

export type Strike = {
  id: number
  damage: number
  label: string
}
