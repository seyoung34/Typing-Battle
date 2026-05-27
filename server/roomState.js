import { loadPromptBank } from './prompts.js'

const DEFAULT_MAX_HP = 100
const MIN_MAX_HP = 50
const MAX_MAX_HP = 300
const SLOT_COUNT = 8
const COUNTDOWN_SECONDS = [3, 2, 1]
const PROMPT_BANK = loadPromptBank()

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

function createRoomId(rooms) {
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

// 이미 사용했거나 현재 보드에 있는 문장을 피해서 가중 랜덤으로 새 문장을 뽑는다.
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

function makePlayer(socket, nickname, maxHp) {
  return {
    hp: maxHp,
    nickname: String(nickname || '이름 없는 도전자').slice(0, 16),
    ready: false,
    socketId: socket.id,
  }
}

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

export function createRoomManager(io) {
  const rooms = new Map()

  function roomList() {
    return [...rooms.values()]
      .filter((room) => room.status === 'waiting' && room.players.length < 2)
      .map(publicRoom)
  }

  function broadcastRoomList() {
    io.emit('room:listUpdated', roomList())
  }

  function findSocketRoom(socketId) {
    return [...rooms.values()].find((room) => room.players.some((player) => player.socketId === socketId))
  }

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

  function beginCountdown(room) {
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
      broadcastRoomList()
    }, 1000)
  }

  function createRoom(socket, { maxHp, nickname, title } = {}) {
    const id = createRoomId(rooms)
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
    joinRoom(socket, room, nickname)
  }

  function joinRoom(socket, room, nickname) {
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
    broadcastRoomList()
  }

  function joinRoomById(socket, { nickname, roomId } = {}) {
    const normalizedRoomId = String(roomId ?? '').trim().toUpperCase()
    joinRoom(socket, rooms.get(normalizedRoomId), nickname)
  }

  function removePlayer(socketId) {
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

    broadcastRoomList()
  }

  function readyPlayer(socketId) {
    const room = findSocketRoom(socketId)

    if (!room || room.status === 'countdown' || room.status === 'playing') {
      return
    }

    const player = room.players.find((nextPlayer) => nextPlayer.socketId === socketId)

    if (!player) {
      return
    }

    if (room.status === 'finished') {
      resetRoomForReady(room)
    }

    const readyPlayer = room.players.find((nextPlayer) => nextPlayer.socketId === socketId)

    if (readyPlayer) {
      readyPlayer.ready = true
    }

    io.to(room.id).emit('game:state', publicGameState(room))
  }

  function unreadyPlayer(socketId) {
    const room = findSocketRoom(socketId)

    if (!room || room.status !== 'waiting') {
      return
    }

    const player = room.players.find((nextPlayer) => nextPlayer.socketId === socketId)

    if (!player) {
      return
    }

    player.ready = false
    io.to(room.id).emit('game:state', publicGameState(room))
  }

  function startGame(socket) {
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

    beginCountdown(room)
  }

  function submitText(socket, { text } = {}) {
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
    broadcastRoomList()
  }

  function surrender(socketId) {
    const room = findSocketRoom(socketId)

    if (!room || room.status !== 'playing') {
      return
    }

    const surrenderer = room.players.find((player) => player.socketId === socketId)
    const winner = room.players.find((player) => player.socketId !== socketId)

    if (!surrenderer || !winner) {
      return
    }

    surrenderer.hp = 0
    room.status = 'finished'
    room.winnerId = winner.socketId
    room.players = room.players.map((player) => ({ ...player, ready: false }))

    io.to(room.id).emit('game:finished', publicGameState(room))
    io.to(room.id).emit('game:state', publicGameState(room))
    broadcastRoomList()
  }

  return {
    createRoom,
    joinRoomById,
    readyPlayer,
    removePlayer,
    roomList,
    startGame,
    submitText,
    surrender,
    unreadyPlayer,
  }
}
