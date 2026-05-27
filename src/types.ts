export type PromptCategory = 'word' | 'short' | 'tongueTwister'
export type Feedback = 'idle' | 'miss'
export type GameStatus = 'waiting' | 'countdown' | 'playing' | 'finished'

export type Prompt = {
  category: PromptCategory
  damage: number
  id: string
  text: string
}

export type Player = {
  hp: number
  nickname: string
  ready: boolean
  socketId: string
}

export type RoomListItem = {
  hostId: string
  id: string
  maxHp: number
  playerCount: number
  players: Pick<Player, 'nickname' | 'ready' | 'socketId'>[]
  roomTitle: string
  status: GameStatus
  title?: string
}

export type GameState = {
  countdown?: number
  hostId: string
  id: string
  maxHp: number
  players: Player[]
  roomTitle: string
  slots: Prompt[]
  status: GameStatus
  title?: string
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
