import express from 'express'
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Server } from 'socket.io'
import { loadPromptBank } from './prompts.js'

const PORT = Number(process.env.PORT ?? 3001)
const DEFAULT_MAX_HP = 100
const MIN_MAX_HP = 50
const MAX_MAX_HP = 300
const SLOT_COUNT = 8
const COUNTDOWN_SECONDS = [3, 2, 1]
const PROMPT_BANK = loadPromptBank()

const rooms = new Map()

function clampMaxHp(value) {
  const nextHp = Number(value)

  if (!Number.isFinite(nextHp)) {
    return DEFAULT_MAX_HP
  }

  return Math.min(MAX_MAX_HP, Math.max(MIN_MAX_HP, Math.round(nextHp)))
}

function normalizeRoomTitle(title, fallbackId) {
  const normalizedTitle = String(title ?? '').trim().slice(0, 24)
  return normalizedTitle || `배틀 방 ${fallbackId}`
}

function createRoomId() {
  let id = ''

  do {
    id = Math.random().toString(36).slice(2, 8).toUpperCase()
  } while (rooms.has(id))

  return id
}

function pickWeightedCategory() {
  const totalWeight = Object.values(PROMPT_BANK.weights).reduce((sum, weight) => sum + weight, 0)
  let roll = Math.random() * totalWeight

  for (const [category, weight] of Object.entries(PROMPT_BANK.weights)) {
    roll -= weight

    if (roll <= 0) {
      return category
    }
  }

  return 'word'
}

function randomPromptFrom(prompts) {
  return prompts[Math.floor(Math.random() * prompts.length)]
}

// 현재 방에서 이미 사용 중인 문장을 제외하고 가중치에 맞는 새 문장 하나를 뽑는다.
function pickPrompt(usedIds = [], blockedIds = []) {
  const blockedSet = new Set(blockedIds)
  const usedSet = new Set(usedIds)
  const category = pickWeightedCategory()
  const categoryPool = PROMPT_BANK.byCategory[category].filter((prompt) => !usedSet.has(prompt.id) && !blockedSet.has(prompt.id))

  if (categoryPool.length > 0) {
    return randomPromptFrom(categoryPool)
  }

  const freshPool = PROMPT_BANK.all.filter((prompt) => !usedSet.has(prompt.id) && !blockedSet.has(prompt.id))

  if (freshPool.length > 0) {
    return randomPromptFrom(freshPool)
  }

  const fallbackPool = PROMPT_BANK.all.filter((prompt) => !blockedSet.has(prompt.id))
  return randomPromptFrom(fallbackPool.length > 0 ? fallbackPool : PROMPT_BANK.all)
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
function makePlayer(socket, nickname, maxHp) {
  return {
    hp: maxHp,
    nickname: String(nickname || '이름 없는 도전자').slice(0, 16),
    ready: false,
    socketId: socket.id,
  }
}

// 로비 방 목록에 노출해도 되는 최소 방 정보만 반환한다.
function publicRoom(room) {
  return {
    id: room.id,
    hostId: room.hostId,
    maxHp: room.maxHp,
    playerCount: room.players.length,
    players: room.players.map((player) => ({
      nickname: player.nickname,
      ready: player.ready,
      socketId: player.socketId,
    })),
    roomTitle: room.title,
    status: room.status,
    title: room.title,
  }
}

// 클라이언트 게임 화면 동기화에 필요한 공개 상태만 반환한다.
function publicGameState(room) {
  return {
    countdown: room.countdown,
    hostId: room.hostId,
    id: room.id,
    maxHp: room.maxHp,
    players: room.players.map((player) => ({
      hp: player.hp,
      nickname: player.nickname,
      ready: player.ready,
      socketId: player.socketId,
    })),
    slots: room.slots,
    roomTitle: room.title,
    status: room.status,
    title: room.title,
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
    hp: room.maxHp,
    ready: false,
  }))
}

// 방장이 시작을 누르면 3-2-1 카운트다운 후 게임을 시작한다.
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
    room.players = room.players.map((player) => ({ ...player, hp: room.maxHp }))
    io.to(room.id).emit('game:started', publicGameState(room))
    io.to(room.id).emit('game:state', publicGameState(room))
    broadcastRoomList(io)
  }, 1000)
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
  room.players.push(makePlayer(socket, nickname, room.maxHp))

  if (!room.hostId) {
    room.hostId = socket.id
  }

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
    if (room.hostId === socketId) {
      room.hostId = room.players[0].socketId
    }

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

  socket.on('room:create', ({ maxHp, nickname, title } = {}) => {
    const id = createRoomId()
    const room = {
      countdown: undefined,
      countdownTimer: undefined,
      hostId: socket.id,
      id,
      maxHp: clampMaxHp(maxHp),
      players: [],
      slots: createSlots(),
      status: 'waiting',
      title: normalizeRoomTitle(title, id),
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
  })

  socket.on('game:start', () => {
    const room = findSocketRoom(socket.id)

    if (!room || room.status !== 'waiting') {
      return
    }

    if (room.hostId !== socket.id) {
      socket.emit('room:error', '방장만 게임을 시작할 수 있습니다.')
      return
    }

    if (room.players.length !== 2 || !room.players.every((player) => player.ready)) {
      socket.emit('room:error', '두 명이 모두 준비해야 시작할 수 있습니다.')
      return
    }

    beginCountdown(io, room)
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

    const damage = prompt.damage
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

  socket.on('game:surrender', () => {
    const room = findSocketRoom(socket.id)

    if (!room || room.status !== 'playing') {
      return
    }

    const surrenderer = room.players.find((player) => player.socketId === socket.id)
    const winner = room.players.find((player) => player.socketId !== socket.id)

    if (!surrenderer || !winner) {
      return
    }

    surrenderer.hp = 0
    room.status = 'finished'
    room.winnerId = winner.socketId
    room.players = room.players.map((player) => ({ ...player, ready: false }))

    io.to(room.id).emit('game:finished', publicGameState(room))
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
  console.log(`Typing Battle server listening on http://localhost:${PORT}`)
})
