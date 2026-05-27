import type { GameState, Player } from '../../types'
import { joinClass } from '../../utils/className'

type RoomInfoPanelProps = {
  canReady: boolean
  canStart: boolean
  cancelReady: () => void
  gameState: GameState
  isHost: boolean
  leaveRoom: () => void
  me: Player | undefined
  readyGame: () => void
  roomTitle: string
  startGame: () => void
  surrenderGame: () => void
}

const readyButtonBase =
  'w-full whitespace-nowrap rounded-md border-2 px-3 py-2 text-[clamp(0.78rem,1vw,0.95rem)] font-black shadow-[2px_3px_0_rgba(15,15,15,0.10)] transition hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:shadow-none'

export function RoomInfoPanel({
  canReady,
  canStart,
  cancelReady,
  gameState,
  isHost,
  leaveRoom,
  me,
  readyGame,
  roomTitle,
  startGame,
  surrenderGame,
}: RoomInfoPanelProps) {
  return (
    <>
      <div className="flex min-w-0 flex-nowrap items-center justify-between gap-2">
        <div className="flex w-full min-w-0 shrink-0 items-center justify-between gap-2">
          <div className="grid min-w-0 flex-1 gap-1">
            <span className="text-[clamp(0.68rem,0.82vw,0.78rem)] font-black text-[var(--danger)]">방 이름</span>
            <strong className="min-w-0 truncate text-[clamp(1.15rem,2vw,2.05rem)] font-black leading-none text-black" title={roomTitle}>
              {roomTitle}
            </strong>
          </div>

          <button className="whitespace-nowrap rounded-md border-2 border-[var(--danger)] bg-white px-2 py-1 text-[clamp(0.68rem,0.82vw,0.8125rem)] font-bold text-[var(--danger)] transition hover:bg-[var(--danger)] hover:text-white" onClick={leaveRoom} type="button">
            나가기
          </button>
        </div>
      </div>

      <div className={joinClass('mt-2 grid min-w-0 gap-2', gameState.status === 'waiting' && isHost && 'grid-cols-2')}>
        {gameState.status === 'waiting' && (
          <button
            className={joinClass(
              readyButtonBase,
              canReady && !me?.ready && 'animate-[ready-bounce_1.35s_ease-in-out_infinite]',
              canReady ? 'border-[#7bbf75] bg-[var(--panel)] text-[#3f7f3c] hover:bg-[#d9f2c6]' : 'border-[#cfe3c5] bg-[var(--panel)] text-[#8ca482]',
            )}
            disabled={!canReady}
            onClick={me?.ready ? cancelReady : readyGame}
            type="button"
          >
            {me?.ready ? '준비 취소' : '준비'}
          </button>
        )}

        {gameState.status === 'waiting' && isHost && (
          <button
            className={joinClass(readyButtonBase, canStart ? 'border-[var(--ink)] bg-[#e7f7d8] text-[var(--ink)] hover:bg-[#d9f2c6]' : 'border-[#dfe8d8] bg-[var(--panel)] text-[var(--muted)]')}
            disabled={!canStart}
            onClick={startGame}
            type="button"
          >
            게임 시작
          </button>
        )}

        {gameState.status === 'playing' && (
          <button className="w-full whitespace-nowrap rounded-md border-2 border-[var(--danger)] bg-white px-3 py-2 text-[clamp(0.78rem,1vw,0.95rem)] font-black text-[var(--danger)] shadow-[2px_3px_0_rgba(15,15,15,0.10)] transition hover:-translate-y-0.5 hover:bg-[var(--danger)] hover:text-white active:translate-y-0" onClick={surrenderGame} type="button">
            기권
          </button>
        )}

        {gameState.status === 'finished' && (
          <button className="w-full whitespace-nowrap rounded-md border-2 border-[#7bbf75] bg-[#e9f8df] px-3 py-2 text-[clamp(0.78rem,1vw,0.95rem)] font-black text-[#3f7f3c] shadow-[2px_3px_0_rgba(15,15,15,0.10)] transition hover:-translate-y-0.5 hover:bg-[#d9f2c6] active:translate-y-0" onClick={readyGame} type="button">
            다시 준비
          </button>
        )}
      </div>
    </>
  )
}
