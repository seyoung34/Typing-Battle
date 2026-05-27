import { useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { SOCKET_URL } from '../constants'
import type { Feedback, GameState, HitEvent, RoomListItem, Strike } from '../types'

type CreateRoomOptions = {
  maxHp: number
  nickname: string
  title: string
}

export function useSocketGame() {
  const socketRef = useRef<Socket | null>(null)
  const startedAt = useRef(performance.now())
  const [socketId, setSocketId] = useState<string>()
  const [isConnected, setIsConnected] = useState(false)
  const [rooms, setRooms] = useState<RoomListItem[]>([])
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [feedback, setFeedback] = useState<Feedback>('idle')
  const [typedCount, setTypedCount] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [totalDamage, setTotalDamage] = useState(0)
  const [opponentStrike, setOpponentStrike] = useState<Strike | null>(null)
  const [myStrike, setMyStrike] = useState<Strike | null>(null)
  const [wrongPulse, setWrongPulse] = useState(0)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    })

    socketRef.current = socket

    socket.on('connect', () => {
      setSocketId(socket.id)
      setIsConnected(true)
      setMessage('')
      socket.emit('room:list')
    })

    socket.on('disconnect', () => {
      setIsConnected(false)
      setMessage('서버 연결이 끊겼습니다.')
    })

    socket.on('room:listUpdated', (nextRooms: RoomListItem[]) => {
      setRooms(nextRooms)
    })

    socket.on('room:joined', (state: GameState) => {
      startedAt.current = performance.now()
      setGameState(state)
      setFeedback('idle')
      setMessage(state.players.length < 2 ? '상대를 기다리는 중입니다.' : '준비 완료를 눌러주세요.')
    })

    socket.on('room:error', (errorMessage: string) => {
      setMessage(errorMessage)
    })

    socket.on('game:started', (state: GameState) => {
      startedAt.current = performance.now()
      setGameState(state)
      setTypedCount(0)
      setMistakes(0)
      setTotalDamage(0)
      setMessage('대전 시작.')
    })

    socket.on('game:state', (state: GameState) => {
      setGameState(state)
    })

    socket.on('game:hit', (event: HitEvent) => {
      const isMyHit = event.attackerId === socket.id
      const strike = {
        damage: event.damage,
        id: Date.now(),
        label: isMyHit ? '내 공격 적중' : '상대 공격 적중',
      }

      if (isMyHit) {
        setOpponentStrike(strike)
        setTotalDamage((current) => current + event.damage)
      } else {
        setMyStrike(strike)
      }
    })

    socket.on('game:submitRejected', ({ reason }: { reason: string }) => {
      setFeedback('miss')
      setWrongPulse((current) => current + 1)
      setMistakes((current) => current + 1)
      setMessage(reason)
    })

    socket.on('game:finished', (state: GameState) => {
      setGameState(state)
      setMessage('대전 종료.')
    })

    socket.on('player:left', () => {
      setMessage('상대가 나갔습니다. 새 상대를 기다립니다.')
    })

    return () => {
      socket.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!opponentStrike) return
    const timeout = window.setTimeout(() => setOpponentStrike(null), 650)
    return () => window.clearTimeout(timeout)
  }, [opponentStrike])

  useEffect(() => {
    if (!myStrike) return
    const timeout = window.setTimeout(() => setMyStrike(null), 650)
    return () => window.clearTimeout(timeout)
  }, [myStrike])

  // 로비에서 새 방을 만들고 바로 해당 방에 참가한다.
  function createRoom({ maxHp, nickname, title }: CreateRoomOptions) {
    socketRef.current?.emit('room:create', { maxHp, nickname, title })
  }

  // 방 코드 또는 방 목록에서 선택한 방으로 참가한다.
  function joinRoom(nickname: string, roomId: string) {
    socketRef.current?.emit('room:join', {
      nickname,
      roomId,
    })
  }

  // 현재 방에서 나가고 클라이언트 화면을 로비 상태로 되돌린다.
  function leaveRoom() {
    socketRef.current?.emit('room:leave')
    setGameState(null)
    setFeedback('idle')
    setMessage('')
  }

  // 서버에 준비 완료를 알린다. 두 명이 모두 준비하면 서버가 카운트다운을 시작한다.
  function readyGame() {
    socketRef.current?.emit('game:ready')
    setMessage('준비 완료. 상대를 기다립니다.')
  }

  // 카운트다운이 시작되기 전 대기 상태에서 준비를 취소한다.
  function cancelReady() {
    socketRef.current?.emit('game:unready')
    setMessage('준비를 취소했습니다.')
  }

  // 방장만 호출하는 시작 요청이다. 서버가 준비 상태와 권한을 최종 검증한다.
  function startGame() {
    socketRef.current?.emit('game:start')
  }

  // 플레이 중 기권을 요청한다. 서버가 상대 승리로 게임을 종료한다.
  function surrenderGame() {
    socketRef.current?.emit('game:surrender')
  }

  // 입력한 문장을 서버에 제출한다. 정답 여부와 데미지는 서버가 판정한다.
  function submitText(text: string) {
    socketRef.current?.emit('game:submitText', { text })
  }

  function refreshRooms() {
    socketRef.current?.emit('room:list')
  }

  return {
    cancelReady,
    createRoom,
    feedback,
    gameState,
    isConnected,
    joinRoom,
    leaveRoom,
    message,
    mistakes,
    myStrike,
    opponentStrike,
    readyGame,
    refreshRooms,
    rooms,
    setFeedback,
    setMessage,
    setMistakes,
    setTypedCount,
    socketId,
    startedAt,
    startGame,
    surrenderGame,
    submitText,
    totalDamage,
    typedCount,
    wrongPulse,
    setWrongPulse,
  }
}
