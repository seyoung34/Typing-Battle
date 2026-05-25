import express from 'express'
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Server } from 'socket.io'

const PORT = Number(process.env.PORT ?? 3001)
const MAX_HP = 100
const SLOT_COUNT = 8
const COUNTDOWN_SECONDS = [3, 2, 1]

const promptDeck = [
  { id: 'rush', text: '돌격', tier: 'quick' },
  { id: 'break-wall', text: '벽 부숴', tier: 'combo' },
  { id: 'no-gap', text: '빈틈 없다', tier: 'combo' },
  { id: 'first-hit', text: '먼저 친다', tier: 'combo' },
  { id: 'warm-hands', text: '손 풀렸지', tier: 'combo' },
  { id: 'speed-up', text: '타자 속도 올려', tier: 'heavy' },
  { id: 'one-more-hit', text: '한 방 더 간다', tier: 'heavy' },
  { id: 'clean-hit', text: '정확하게 꽂아', tier: 'heavy' },
  { id: 'wall-lost', text: '벽은 이미 졌다', tier: 'heavy' },
  { id: 'last-combo', text: '마지막 콤보 입력', tier: 'heavy' },
  { id: 'dont-blink', text: '눈 깜빡 마', tier: 'combo' },
  { id: 'crack-open', text: '금이 간다', tier: 'quick' },
]

const damageByTier = {
  quick: 8,
  combo: 12,
  heavy: 18,
}

const rooms = new Map()

function createRoomId() {
  let id = ''

  do {
    id = Math.random().toString(36).slice(2, 8).toUpperCase()
  } while (rooms.has(id))

  return id
}

// 현재 방에서 이미 사용 중인 문장을 제외하고 새 문장 하나를 뽑는다.
function pickPrompt(usedIds = [], blockedIds = []) {
  const pool = promptDeck.filter((prompt) => !usedIds.includes(prompt.id) && !blockedIds.includes(prompt.id))
  const fallbackPool = promptDeck.filter((prompt) => !blockedIds.includes(prompt.id))
  const nextPool = pool.length > 0 ? pool : fallbackPool
  return nextPool[Math.floor(Math.random() * nextPool.length)]
}

// 한 방의 공용 문장 보드에 들어갈 슬롯 목록을 만든다.
function createSlots(usedIds = []) {
  const slots = []

  for (let index = 0; index < SLOT_COUNT; index += 1) {
    slots.push(
      pickPrompt(
        usedIds,
        slots.map((slot) => slot.id),
      ),
    )
  }

  return slots
}

// 소켓 연결 하나를 게임 플레이어 데이터로 변환한다.
function makePlayer(socket, nickname) {
  return {
    hp: MAX_HP,
    nickname: String(nickname || '이름 없는 도전자').slice(0, 16),
    ready: false,
    socketId: socket.id,
  }
}

// 로비 방 목록에 노출해도 되는 최소 방 정보만 반환한다.
function publicRoom(room) {
  return {
    id: room.id,
    playerCount: room.players.length,
    players: room.players.map((player) => ({
      nickname: player.nickname,
      ready: player.ready,
      socketId: player.socketId,
    })),
    status: room.status,
  }
}

// 클라이언트 게임 화면 동기화에 필요한 공개 상태만 반환한다.
function publicGameState(room) {
  return {
    countdown: room.countdown,
    id: room.id,
    players: room.players.map((player) => ({
      hp: player.hp,
      nickname: player.nickname,
      ready: player.ready,
      socketId: player.socketId,
    })),
    slots: room.slots,
    status: room.status,
    usedPromptIds: room.usedPromptIds,
    winnerId: room.winnerId,
  }
}

// 아직 입장 가능한 대기 방만 로비 목록으로 제공한다.
function roomList() {
  return [...rooms.values()]
    .filter((room) => room.status === 'waiting' && room.players.length < 2)
    .map(publicRoom)
}

// 모든 접속자에게 최신 열린 방 목록을 전파한다.
function broadcastRoomList(io) {
  io.emit('room:listUpdated', roomList())
}

// 소켓 ID가 속한 방을 찾아 서버 authoritative state에 접근한다.
function findSocketRoom(socketId) {
  return [...rooms.values()].find((room) => room.players.some((player) => player.socketId === socketId))
}

// 재대전이나 상대 이탈 후 방을 다시 준비 상태로 초기화한다.
function resetRoomForReady(room) {
  room.countdown = undefined
  room.countdownTimer = undefined
  room.slots = createSlots()
  room.status = 'waiting'
  room.usedPromptIds = []
  room.winnerId = undefined
  room.players = room.players.map((player) => ({
    ...player,
    hp: MAX_HP,
    ready: false,
  }))
}

// 두 플레이어가 모두 준비하면 3-2-1 카운트다운 후 게임을 시작한다.
function beginCountdown(io, room) {
  if (room.status === 'countdown') {
    return
  }

  room.status = 'countdown'
  room.countdown = COUNTDOWN_SECONDS[0]
  io.to(room.id).emit('game:state', publicGameState(room))

  let index = 0
  room.countdownTimer = setInterval(() => {
    index += 1

    if (index < COUNTDOWN_SECONDS.length) {
      room.countdown = COUNTDOWN_SECONDS[index]
      io.to(room.id).emit('game:state', publicGameState(room))
      return
    }

    clearInterval(room.countdownTimer)
    room.countdownTimer = undefined
    room.countdown = undefined
    room.status = 'playing'
    room.players = room.players.map((player) => ({ ...player, hp: MAX_HP }))
    io.to(room.id).emit('game:started', publicGameState(room))
    io.to(room.id).emit('game:state', publicGameState(room))
    broadcastRoomList(io)
  }, 1000)
}

// 시작 조건을 만족하는지 확인하고 카운트다운을 트리거한다.
function maybeStartCountdown(io, room) {
  if (room.players.length === 2 && room.players.every((player) => player.ready)) {
    beginCountdown(io, room)
  }
}

// 방 입장 요청을 검증하고 참가자를 방에 연결한다.
function joinRoom(io, socket, room, nickname) {
  if (!room) {
    socket.emit('room:error', '존재하지 않는 방입니다.')
    return
  }

  if (room.players.length >= 2) {
    socket.emit('room:error', '이미 가득 찬 방입니다.')
    return
  }

  if (room.players.some((player) => player.socketId === socket.id)) {
    socket.emit('room:joined', publicGameState(room))
    return
  }

  socket.join(room.id)
  room.players.push(makePlayer(socket, nickname))

  if (room.slots.length === 0) {
    room.slots = createSlots()
  }

  socket.emit('room:joined', publicGameState(room))
  io.to(room.id).emit('game:state', publicGameState(room))
  broadcastRoomList(io)
}

// 연결 종료나 나가기 요청 시 방 상태를 안전하게 정리한다.
function removePlayer(io, socketId) {
  const room = findSocketRoom(socketId)

  if (!room) {
    return
  }

  const socket = io.sockets.sockets.get(socketId)
  socket?.leave(room.id)

  if (room.countdownTimer) {
    clearInterval(room.countdownTimer)
    room.countdownTimer = undefined
  }

  room.players = room.players.filter((player) => player.socketId !== socketId)

  if (room.players.length === 0) {
    rooms.delete(room.id)
  } else {
    resetRoomForReady(room)
    room.players = room.players.map((player) => ({ ...player, ready: false }))
    io.to(room.id).emit('player:left')
    io.to(room.id).emit('game:state', publicGameState(room))
  }

  broadcastRoomList(io)
}

const app = express()
const server = createServer(app)
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN ?? '*',
  },
})

const __dirname = dirname(fileURLToPath(import.meta.url))
const distPath = join(__dirname, '..', 'dist')
app.use(express.static(distPath))
app.use((_request, response) => {
  response.sendFile(join(distPath, 'index.html'))
})

io.on('connection', (socket) => {
  socket.emit('room:listUpdated', roomList())

  socket.on('room:list', () => {
    socket.emit('room:listUpdated', roomList())
  })

  socket.on('room:create', ({ nickname } = {}) => {
    const id = createRoomId()
    const room = {
      countdown: undefined,
      countdownTimer: undefined,
      id,
      players: [],
      slots: createSlots(),
      status: 'waiting',
      usedPromptIds: [],
      winnerId: undefined,
    }

    rooms.set(id, room)
    joinRoom(io, socket, room, nickname)
  })

  socket.on('room:join', ({ nickname, roomId } = {}) => {
    const normalizedRoomId = String(roomId ?? '').trim().toUpperCase()
    joinRoom(io, socket, rooms.get(normalizedRoomId), nickname)
  })

  socket.on('game:ready', () => {
    const room = findSocketRoom(socket.id)

    if (!room || room.status === 'countdown' || room.status === 'playing') {
      return
    }

    const player = room.players.find((nextPlayer) => nextPlayer.socketId === socket.id)

    if (!player) {
      return
    }

    if (room.status === 'finished') {
      resetRoomForReady(room)
    }

    const readyPlayer = room.players.find((nextPlayer) => nextPlayer.socketId === socket.id)

    if (readyPlayer) {
      readyPlayer.ready = true
    }

    io.to(room.id).emit('game:state', publicGameState(room))
    maybeStartCountdown(io, room)
  })

  socket.on('game:unready', () => {
    const room = findSocketRoom(socket.id)

    if (!room || room.status !== 'waiting') {
      return
    }

    const player = room.players.find((nextPlayer) => nextPlayer.socketId === socket.id)

    if (!player) {
      return
    }

    player.ready = false
    io.to(room.id).emit('game:state', publicGameState(room))
  })

  socket.on('game:submitText', ({ text } = {}) => {
    const room = findSocketRoom(socket.id)

    if (!room || room.status !== 'playing') {
      socket.emit('game:submitRejected', { reason: '게임이 아직 시작되지 않았습니다.' })
      return
    }

    const attacker = room.players.find((player) => player.socketId === socket.id)
    const defender = room.players.find((player) => player.socketId !== socket.id)
    const submittedText = String(text ?? '').trim()
    const prompt = room.slots.find((slot) => slot.text === submittedText)

    if (!attacker || !defender || !prompt) {
      socket.emit('game:submitRejected', { reason: '일치하는 문장이 없습니다.' })
      return
    }

    const damage = damageByTier[prompt.tier] + Math.floor(prompt.text.length / 4)
    defender.hp = Math.max(0, defender.hp - damage)
    room.usedPromptIds.push(prompt.id)

    const blockedIds = room.slots.filter((slot) => slot.id !== prompt.id).map((slot) => slot.id)
    const replacement = pickPrompt(room.usedPromptIds, blockedIds)
    room.slots = room.slots.map((slot) => (slot.id === prompt.id ? replacement : slot))

    io.to(room.id).emit('game:hit', {
      attackerId: attacker.socketId,
      defenderId: defender.socketId,
      damage,
      promptId: prompt.id,
    })

    if (defender.hp <= 0) {
      room.status = 'finished'
      room.winnerId = attacker.socketId
      room.players = room.players.map((player) => ({ ...player, ready: false }))
      io.to(room.id).emit('game:finished', publicGameState(room))
    }

    io.to(room.id).emit('game:state', publicGameState(room))
    broadcastRoomList(io)
  })

  socket.on('room:leave', () => {
    removePlayer(io, socket.id)
  })

  socket.on('disconnect', () => {
    removePlayer(io, socket.id)
  })
})

server.listen(PORT, () => {
  console.log(`Typing Duel server listening on http://localhost:${PORT}`)
})
