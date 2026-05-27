import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { DuelArena } from './components/DuelArena'
import { Lobby } from './components/Lobby'
import { useSocketGame } from './hooks/useSocketGame'
import { getAccuracy, getPlayerPair } from './utils/game'
import './style.css'

function App() {
  const [nickname, setNickname] = useState('도전자')
  const [roomMaxHp, setRoomMaxHp] = useState(100)
  const [roomTitle, setRoomTitle] = useState('한판 붙자')
  const [roomCode, setRoomCode] = useState('')
  const game = useSocketGame()
  const { me, opponent } = getPlayerPair(game.gameState, game.socketId)
  const accuracy = getAccuracy(game.typedCount, game.mistakes)

  if (!game.gameState) {
    return (
      <Lobby
        createRoom={game.createRoom}
        isConnected={game.isConnected}
        joinRoom={game.joinRoom}
        message={game.message}
        nickname={nickname}
        refreshRooms={game.refreshRooms}
        roomCode={roomCode}
        roomMaxHp={roomMaxHp}
        roomTitle={roomTitle}
        rooms={game.rooms}
        setNickname={setNickname}
        setRoomCode={setRoomCode}
        setRoomMaxHp={setRoomMaxHp}
        setRoomTitle={setRoomTitle}
      />
    )
  }

  return (
    <DuelArena
      accuracy={accuracy}
      cancelReady={game.cancelReady}
      feedback={game.feedback}
      gameState={game.gameState}
      leaveRoom={game.leaveRoom}
      me={me}
      message={game.message}
      myStrike={game.myStrike}
      nickname={nickname}
      opponent={opponent}
      opponentStrike={game.opponentStrike}
      readyGame={game.readyGame}
      setFeedback={game.setFeedback}
      setTypedCount={game.setTypedCount}
      setWrongPulse={game.setWrongPulse}
      socketId={game.socketId}
      startedAt={game.startedAt}
      startGame={game.startGame}
      surrenderGame={game.surrenderGame}
      submitText={game.submitText}
      totalDamage={game.totalDamage}
      typedCount={game.typedCount}
      wrongPulse={game.wrongPulse}
    />
  )
}

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
