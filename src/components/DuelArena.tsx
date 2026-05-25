import { useRef, type MutableRefObject } from 'react'
import { damageByTier, MAX_HP } from '../constants'
import type { Feedback, GameState, Player, Strike } from '../types'
import { getHpPercent, getThreatLabel, isTrackedKey } from '../utils/game'

type DuelArenaProps = {
  accuracy: number
  cancelReady: () => void
  feedback: Feedback
  gameState: GameState
  leaveRoom: () => void
  me: Player | undefined
  message: string
  myStrike: Strike | null
  nickname: string
  opponent: Player | undefined
  opponentStrike: Strike | null
  readyGame: () => void
  setFeedback: (feedback: Feedback) => void
  setTypedCount: (updater: (current: number) => number) => void
  setWrongPulse: (updater: (current: number) => number) => void
  socketId: string | undefined
  startedAt: MutableRefObject<number>
  submitText: (text: string) => void
  totalDamage: number
  typedCount: number
  wrongPulse: number
}

const panelClass = 'min-w-0 border-[3px] border-black bg-[#eeeeee] p-4'
const buttonClass = 'border-[3px] border-black bg-white px-4 py-2 font-bold hover:bg-[#dddddd] disabled:cursor-not-allowed disabled:border-[#999999] disabled:text-[#999999]'

function joinClass(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ')
}

function statusText(status: GameState['status']) {
  if (status === 'playing') return '대전 중'
  if (status === 'countdown') return '시작 대기'
  if (status === 'finished') return '종료'
  return '준비 대기'
}

export function DuelArena({
  accuracy,
  cancelReady,
  feedback,
  gameState,
  leaveRoom,
  me,
  message,
  myStrike,
  nickname,
  opponent,
  opponentStrike,
  readyGame,
  setFeedback,
  setTypedCount,
  setWrongPulse,
  socketId,
  startedAt,
  submitText,
  totalDamage,
  typedCount,
  wrongPulse,
}: DuelArenaProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const isComposing = useRef(false)
  const myHp = me?.hp ?? MAX_HP
  const opponentHp = opponent?.hp ?? MAX_HP
  const myHpPercent = getHpPercent(myHp)
  const opponentHpPercent = getHpPercent(opponentHp)
  const lockedCount = gameState.usedPromptIds.length
  const winner = gameState.winnerId ? gameState.players.find((player) => player.socketId === gameState.winnerId) : undefined
  const didWin = Boolean(gameState.winnerId && gameState.winnerId === socketId)
  const canReady = gameState.players.length === 2 && gameState.status !== 'countdown' && gameState.status !== 'playing'
  const clearSeconds = gameState.status === 'finished' ? Math.max(0, (performance.now() - startedAt.current) / 1000) : 0

  function clearTypingInput() {
    if (inputRef.current) {
      inputRef.current.value = ''
    }
  }

  // 입력창의 값을 서버에 제출한다. 문장 일치 여부와 선점 판정은 서버가 결정한다.
  function handleSubmitInput() {
    if (gameState.status !== 'playing') {
      return
    }

    const submittedValue = inputRef.current?.value.trim() ?? ''
    clearTypingInput()

    if (!submittedValue) {
      setFeedback('miss')
      setWrongPulse((current) => current + 1)
      return
    }

    setFeedback('idle')
    submitText(submittedValue)
  }

  return (
    <main className="grid min-h-[100svh] bg-white p-3 text-black max-lg:auto-rows-auto max-lg:gap-3 lg:h-[100svh] lg:grid-cols-[minmax(170px,18vw)_minmax(0,1fr)_minmax(170px,18vw)] lg:grid-rows-[minmax(130px,24svh)_minmax(0,38svh)_minmax(170px,30svh)] lg:gap-5 lg:overflow-hidden">
      <aside className={joinClass(panelClass, 'grid content-start gap-3 lg:col-start-1 lg:row-start-1')}>
        <h2 className="text-3xl font-bold">방 정보</h2>
        <strong className="text-xl">{gameState.id}</strong>
        <p className="font-bold">{gameState.players.length}/2명</p>
        <p>{statusText(gameState.status)}</p>
        <div className="grid gap-2 text-sm">
          {gameState.players.map((player) => (
            <span className="border-2 border-black bg-white px-2 py-1" key={player.socketId}>
              {player.nickname} {player.ready ? '준비완료' : '대기'}
            </span>
          ))}
        </div>
      </aside>

      <section
        className={joinClass(panelClass, 'relative grid content-center gap-3 lg:col-start-2 lg:row-start-1', opponentStrike && 'animate-[hp-hit_220ms_ease-out]')}
        aria-label="상대방 HP"
      >
        <div className="flex items-center gap-4">
          <span className="shrink-0 text-3xl font-bold">상대방 HP</span>
          <strong className="text-3xl font-bold">{opponentHp}</strong>
          <div className="h-8 min-w-0 flex-1 border-[3px] border-black bg-white">
            <div className="h-full bg-[#999999] transition-[width] duration-300" style={{ width: `${opponentHpPercent}%` }} />
          </div>
        </div>
        <small className="font-bold">{getThreatLabel(opponentHpPercent)}</small>
        {opponentStrike && (
          <output key={opponentStrike.id} className="absolute right-5 top-4 animate-[damage-pop_650ms_ease-out] text-2xl font-bold text-red-600" aria-live="polite">
            -{opponentStrike.damage}
          </output>
        )}
      </section>

      <aside className={joinClass(panelClass, 'grid content-start gap-3 lg:col-start-3 lg:row-start-1')}>
        <h2 className="text-center text-3xl font-bold">상대방 정보</h2>
        <strong className="truncate text-center text-2xl">{opponent?.nickname ?? '상대 대기'}</strong>
        <p className="text-center font-bold">HP {opponentHp}</p>
        <p className="text-center">{opponent?.ready ? '준비 완료' : '대기 중'}</p>
      </aside>

      <section className={joinClass(panelClass, 'relative grid min-h-[300px] content-start gap-4 overflow-hidden lg:col-span-3 lg:row-start-2 lg:min-h-0')}>
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-4xl font-bold">문장 보드</h2>
          <strong className="border-2 border-black bg-white px-3 py-1 text-lg">
            {gameState.status === 'countdown'
              ? `${gameState.countdown}`
              : gameState.status === 'waiting'
                ? '준비 완료를 눌러주세요'
                : 'Enter로 제출'}
          </strong>
        </div>

        {gameState.status === 'countdown' && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-[#eeeeee]/90 text-7xl font-bold animate-[countdown-pop_360ms_ease-out]">
            {gameState.countdown ?? '시작'}
          </div>
        )}

        <div
          className={joinClass(
            'grid min-h-0 grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-4',
            feedback === 'miss' && 'animate-[card-miss_260ms_ease-out]',
          )}
          key={wrongPulse}
        >
          {gameState.slots.map((slot) => (
            <div className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-[3px] border-black bg-white px-4 py-3" key={slot.id}>
              <strong className="truncate text-xl font-bold xl:text-2xl">{slot.text}</strong>
              <small className="text-xl font-bold text-red-600">{damageByTier[slot.tier] + Math.floor(slot.text.length / 4)}</small>
            </div>
          ))}
        </div>
      </section>

      <aside className={joinClass(panelClass, 'grid content-center gap-3 lg:col-start-1 lg:row-start-3')}>
        <h2 className="text-center text-3xl font-bold">내 정보</h2>
        <strong className="truncate text-center text-2xl">{me?.nickname ?? nickname}</strong>
        <p className="text-center font-bold">HP {myHp}</p>
        <div className="grid grid-cols-2 gap-2 text-sm font-bold">
          <span className="border-2 border-black bg-white px-2 py-1">입력 {typedCount}</span>
          <span className="border-2 border-black bg-white px-2 py-1">정확도 {accuracy.toFixed(1)}%</span>
          <span className="border-2 border-black bg-white px-2 py-1">피해 {totalDamage}</span>
          <span className="border-2 border-black bg-white px-2 py-1">선점 {lockedCount}</span>
        </div>
      </aside>

      <section className="grid min-h-[260px] min-w-0 gap-4 overflow-hidden lg:col-start-2 lg:col-span-2 lg:row-start-3 lg:min-h-0">
        <div className={joinClass(panelClass, 'relative flex items-center gap-4', myStrike && 'animate-[hp-hit_220ms_ease-out]')}>
          <span className="shrink-0 text-3xl font-bold">내 HP</span>
          <strong className="text-3xl font-bold">{myHp}</strong>
          <div className="h-8 min-w-0 flex-1 border-[3px] border-black bg-white">
            <div className="h-full bg-[#999999] transition-[width] duration-300" style={{ width: `${myHpPercent}%` }} />
          </div>
          {myStrike && (
            <output key={myStrike.id} className="absolute right-5 top-2 animate-[damage-pop_650ms_ease-out] text-2xl font-bold text-red-600" aria-live="polite">
              -{myStrike.damage}
            </output>
          )}
        </div>

        {gameState.status === 'finished' ? (
          <div className={joinClass(panelClass, 'grid min-h-0 gap-3 overflow-y-auto bg-white')}>
            <p className="text-xl font-bold">{didWin ? '승리' : '패배'}</p>
            <h1 className="text-3xl font-bold">{winner?.nickname ?? '승자'} 승</h1>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['입력 수', typedCount],
                ['정확도', `${accuracy.toFixed(1)}%`],
                ['총 데미지', totalDamage],
                ['시간', `${clearSeconds.toFixed(1)}s`],
              ].map(([label, value]) => (
                <span className="border-2 border-black bg-[#eeeeee] px-3 py-2 font-bold" key={label}>
                  <b className="block text-xl">{value}</b>
                  {label}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button className={buttonClass} type="button" onClick={readyGame}>
                다시 준비하기
              </button>
              <button className={buttonClass} type="button" onClick={leaveRoom}>
                로비로
              </button>
            </div>
          </div>
        ) : (
          <div className={joinClass(panelClass, 'relative grid min-h-0 min-w-0 gap-3 bg-white')}>
            {gameState.status === 'waiting' ? (
              <div className="grid place-items-center border-[3px] border-black bg-[#eeeeee] p-8 text-center text-2xl font-bold">
                준비를 눌러주세요
              </div>
            ) : (
              <label
                className={joinClass(
                  'grid min-w-0 gap-3 border-[3px] border-black bg-[#eeeeee] p-4',
                  feedback === 'miss' && 'animate-[input-miss_260ms_ease-out] border-red-600',
                )}
                htmlFor="typing-input"
                key={`input-${wrongPulse}`}
              >
                <span className="text-2xl font-bold">{feedback === 'miss' ? '일치 실패' : '내 입력 창'}</span>
                <input
                  className="min-h-16 min-w-0 border-[3px] border-black bg-white px-4 text-2xl font-bold outline-none"
                  autoComplete="off"
                  autoFocus
                  disabled={gameState.status !== 'playing'}
                  id="typing-input"
                  onCompositionEnd={() => {
                    isComposing.current = false
                  }}
                  onCompositionStart={() => {
                    isComposing.current = true
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      if (!isComposing.current) {
                        event.preventDefault()
                        handleSubmitInput()
                      }
                      return
                    }

                    if (isTrackedKey(event.key)) {
                      setTypedCount((current) => current + 1)
                    }

                    if (feedback !== 'idle') {
                      setFeedback('idle')
                    }
                  }}
                  placeholder={gameState.status === 'playing' ? '보드의 문장을 입력하고 Enter' : '곧 시작합니다'}
                  ref={inputRef}
                  spellCheck={false}
                />
              </label>
            )}

            <div className="flex flex-wrap justify-end gap-2 lg:absolute lg:bottom-4 lg:right-4">
              {gameState.status === 'waiting' && (
                <button className={buttonClass} disabled={!canReady} onClick={me?.ready ? cancelReady : readyGame} type="button">
                  {me?.ready ? '준비 취소' : '준비'}
                </button>
              )}
              <button className={buttonClass} onClick={leaveRoom} type="button">
                나가기
              </button>
            </div>
            {message && <p className="pr-0 font-bold lg:pr-40">{message}</p>}
          </div>
        )}
      </section>
    </main>
  )
}
