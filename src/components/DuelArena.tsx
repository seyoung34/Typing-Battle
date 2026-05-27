import { useRef, type MutableRefObject } from 'react'
import { MAX_HP } from '../constants'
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
  startGame: () => void
  surrenderGame: () => void
  submitText: (text: string) => void
  totalDamage: number
  typedCount: number
  wrongPulse: number
}

const panelClass = 'min-w-0 rounded-lg border-2 border-[var(--ink)] bg-white/95 p-4 shadow-[6px_8px_0_rgba(15,15,15,0.16)]'

function joinClass(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ')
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
  startGame,
  surrenderGame,
  submitText,
  totalDamage,
  typedCount,
  wrongPulse,
}: DuelArenaProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const isComposing = useRef(false)
  const maxHp = gameState.maxHp ?? MAX_HP
  const myHp = me?.hp ?? maxHp
  const opponentHp = opponent?.hp ?? maxHp
  const myHpPercent = getHpPercent(myHp, maxHp)
  const opponentHpPercent = getHpPercent(opponentHp, maxHp)
  const lockedCount = gameState.usedPromptIds.length
  const winner = gameState.winnerId ? gameState.players.find((player) => player.socketId === gameState.winnerId) : undefined
  const didWin = Boolean(gameState.winnerId && gameState.winnerId === socketId)
  const isHost = gameState.hostId === socketId
  const canReady = gameState.players.length === 2 && gameState.status !== 'countdown' && gameState.status !== 'playing'
  const canStart = isHost && gameState.status === 'waiting' && gameState.players.length === 2 && gameState.players.every((player) => player.ready)
  const clearSeconds = gameState.status === 'finished' ? Math.max(0, (performance.now() - startedAt.current) / 1000) : 0
  const roomTitle = gameState.roomTitle || gameState.title || gameState.id
  const showPromptSlots = gameState.status === 'playing'
  const readySlots = [gameState.players[0], gameState.players[1]]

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
    <main className="grid min-h-[100svh] bg-[var(--paper)] p-3 text-[var(--ink)] max-lg:auto-rows-auto max-lg:gap-4 lg:h-[100svh] lg:grid-cols-[minmax(235px,19vw)_minmax(0,1fr)_minmax(235px,19vw)] lg:grid-rows-[minmax(136px,0.75fr)_minmax(270px,1.5fr)_minmax(170px,0.82fr)] lg:gap-4 lg:overflow-hidden">
      <aside className={joinClass(panelClass, 'grid content-start gap-2 overflow-hidden p-3 lg:col-start-1 lg:row-start-1')}>
        <div className="flex items-center justify-between min-w-0 gap-2 flex-nowrap">

          <div className="flex items-center justify-between w-full min-w-0 gap-2 shrink-0">

            <div className="grid min-w-0 flex-1 gap-1">
              <span className="text-[clamp(0.68rem,0.82vw,0.78rem)] font-black text-[var(--danger)]">방 이름</span>
              <strong className="min-w-0 truncate text-[clamp(1.15rem,2vw,2.05rem)] font-black leading-none text-black" title={roomTitle}>{roomTitle}</strong>
            </div>

            <button className="whitespace-nowrap rounded-md border-2 border-[var(--danger)] bg-white px-2 py-1 text-[clamp(0.68rem,0.82vw,0.8125rem)] font-bold text-[var(--danger)] transition hover:bg-[var(--danger)] hover:text-white" onClick={leaveRoom} type="button">
              나가기
            </button>
          </div>
        </div>
        <div className={joinClass('grid min-w-0 gap-2 mt-2', gameState.status === 'waiting' && isHost && 'grid-cols-2')}>
          {gameState.status === 'waiting' && (
            <button
              className={joinClass(
                'w-full whitespace-nowrap rounded-md border-2 px-3 py-2 text-[clamp(0.78rem,1vw,0.95rem)] font-black shadow-[2px_3px_0_rgba(15,15,15,0.10)] transition hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:shadow-none',
                canReady && !me?.ready && 'animate-[ready-bounce_1.35s_ease-in-out_infinite]',
                canReady
                  ? 'border-[#7bbf75] bg-[var(--panel)] text-[#3f7f3c] hover:bg-[#d9f2c6]'
                  : 'border-[#cfe3c5] bg-[var(--panel)] text-[#8ca482]',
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
              className={joinClass(
                'w-full whitespace-nowrap rounded-md border-2 px-3 py-2 text-[clamp(0.78rem,1vw,0.95rem)] font-black shadow-[2px_3px_0_rgba(15,15,15,0.10)] transition hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:shadow-none',
                canStart
                  ? 'border-[var(--ink)] bg-[#e7f7d8] text-[var(--ink)] hover:bg-[#d9f2c6]'
                  : 'border-[#dfe8d8] bg-[var(--panel)] text-[var(--muted)]',
              )}
              disabled={!canStart}
              onClick={startGame}
              type="button"
            >
              게임 시작
            </button>
          )}
          {gameState.status === 'playing' && (
            <button
              className="w-full whitespace-nowrap rounded-md border-2 border-[var(--danger)] bg-white px-3 py-2 text-[clamp(0.78rem,1vw,0.95rem)] font-black text-[var(--danger)] shadow-[2px_3px_0_rgba(15,15,15,0.10)] transition hover:-translate-y-0.5 hover:bg-[var(--danger)] hover:text-white active:translate-y-0"
              onClick={surrenderGame}
              type="button"
            >
              기권
            </button>
          )}
          {gameState.status === 'finished' && (
            <button
              className="w-full whitespace-nowrap rounded-md border-2 border-[#7bbf75] bg-[#e9f8df] px-3 py-2 text-[clamp(0.78rem,1vw,0.95rem)] font-black text-[#3f7f3c] shadow-[2px_3px_0_rgba(15,15,15,0.10)] transition hover:-translate-y-0.5 hover:bg-[#d9f2c6] active:translate-y-0"
              onClick={readyGame}
              type="button"
            >
              다시 준비
            </button>
          )}
        </div>



      </aside>

      <section className={joinClass(panelClass, 'relative grid content-center gap-4 overflow-hidden lg:col-start-2 lg:row-start-1', opponentStrike && 'animate-[hp-hit_220ms_ease-out]')} aria-label="상대방 HP">
        <div className="flex items-center min-w-0 gap-4">
          <span className="shrink-0 text-[clamp(1.5rem,2.2vw,2.6rem)] font-black">상대 HP</span>
          <strong className="text-[clamp(2rem,3vw,3.3rem)] font-black text-[var(--danger)]">{opponentHp}</strong>
          <div className="h-6 min-w-0 flex-1 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-white">
            <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--danger),#f59d2a)] transition-[width] duration-300" style={{ width: `${opponentHpPercent}%` }} />
          </div>
        </div>
        <small className="font-black text-[var(--muted)]">{getThreatLabel(opponentHpPercent)}</small>
        {opponentStrike && (
          <output key={opponentStrike.id} className="absolute right-6 top-5 animate-[damage-pop_650ms_ease-out] text-3xl font-black text-[var(--danger)]" aria-live="polite">
            -{opponentStrike.damage}
          </output>
        )}
      </section>

      <aside className={joinClass(panelClass, 'grid content-start gap-2 overflow-hidden p-3 lg:col-start-3 lg:row-start-1')}>

        <h2 className="whitespace-nowrap text-[clamp(0.75rem,1vw,0.875rem)] font-black text-[var(--danger)]">상대방 정보</h2>
        <strong className="truncate text-[clamp(1.35rem,2.4vw,2.5rem)] font-black leading-none">{opponent?.nickname ?? '상대 대기'}</strong>
        {opponent?.socketId === gameState.hostId && <span className="w-fit rounded bg-[#e9f8df] px-2 py-1 text-xs font-black text-[#3f7f3c]">방장</span>}
        <p className="text-[clamp(0.78rem,1.1vw,0.95rem)] font-bold text-[var(--muted)]">{opponent?.ready ? '준비 완료' : '대기 중'}</p>
      </aside>

      <section className={joinClass(panelClass, 'relative grid min-h-[clamp(280px,44svh,430px)] content-stretch gap-4 overflow-hidden lg:col-span-3 lg:row-start-2 lg:min-h-0')}>

        {gameState.status === 'finished' ? (
          <div className="grid min-h-0 place-items-center gap-4 overflow-hidden rounded-lg bg-[var(--panel)] p-[clamp(1rem,3vw,2rem)] text-center">
            <p className={`text-[clamp(2.2rem,7vw,5.5rem)] font-black leading-none ${didWin ? 'text-[var(--self-dark)]' : 'text-[var(--danger)]'}`}>{didWin ? '승리' : '패배'}</p>
            <strong className="text-[clamp(1.3rem,3vw,2.5rem)] font-black">{winner?.nickname ?? '승자'} 승</strong>
            <p className="max-w-2xl text-[clamp(1rem,2vw,1.45rem)] font-bold text-[var(--muted)]">아래 결과를 확인하고 다시 준비하거나 로비로 이동하세요.</p>
          </div>
        ) : gameState.status === 'countdown' ? (
          <div className="grid min-h-0 place-items-center overflow-hidden rounded-lg bg-[var(--panel)] p-[clamp(0.75rem,2.5vw,1.5rem)]">
            <div className="grid w-full max-w-5xl items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              {readySlots.map((player, index) => (
                <div
                  className={joinClass(
                    'grid min-w-0 gap-2 rounded-lg bg-white p-4 shadow-[0_2px_8px_rgba(15,15,15,0.08)]',
                    index === 0 ? 'animate-[ready-spread-left_520ms_cubic-bezier(0.2,0.8,0.2,1)_both]' : 'animate-[ready-spread-right_520ms_cubic-bezier(0.2,0.8,0.2,1)_both]',
                  )}
                  key={player?.socketId ?? `empty-${index}`}
                >
                  <span className="text-sm font-black text-[var(--muted)]">{player?.socketId === socketId ? '나' : '상대'}</span>
                  <strong className="truncate text-[clamp(1.25rem,2.5vw,2.2rem)] font-black">{player?.nickname ?? '입장 대기'}</strong>
                  <span className={joinClass('rounded-md px-3 py-2 text-center text-base font-black', player?.ready ? 'bg-[#e8f8ed] text-[var(--self-dark)]' : 'bg-[var(--panel)] text-[var(--muted)]')}>
                    {player?.ready ? '준비 완료' : '대기 중'}
                  </span>
                </div>
              )).flatMap((card, index) =>
                index === 0
                  ? [
                    card,
                    <div className="animate-[countdown-pop_360ms_ease-out] text-center text-[clamp(4.5rem,13vw,9rem)] font-black leading-none text-[var(--ink)]" key="countdown">
                      {gameState.countdown ?? '시작'}
                    </div>,
                  ]
                  : [card],
              )}
            </div>
          </div>
        ) : !showPromptSlots ? (
          <div className="grid min-h-0 content-center place-items-center gap-5 overflow-hidden rounded-lg bg-[var(--panel)] p-[clamp(1rem,3vw,2rem)]">
            <div className="grid w-full max-w-4xl gap-3 sm:grid-cols-2">
              {gameState.players.map((player) => (
                <div className="grid gap-2 rounded-lg bg-white p-4 shadow-[0_2px_8px_rgba(15,15,15,0.08)]" key={player.socketId}>
                  <span className="text-sm font-black text-[var(--muted)]">{player.socketId === socketId ? '나' : '상대'}</span>
                  <strong className="truncate text-[clamp(1.4rem,3vw,2.4rem)] font-black">{player.nickname}</strong>
                  <span className={joinClass('rounded-md px-3 py-2 text-center text-base font-black', player.ready ? 'bg-[#e8f8ed] text-[var(--self-dark)]' : 'bg-[var(--panel)] text-[var(--muted)]')}>
                    {player.ready ? '준비 완료' : '대기 중'}
                  </span>
                </div>
              ))}
              {gameState.players.length < 2 && (
                <div className="grid gap-2 rounded-lg bg-white p-4 shadow-[0_2px_8px_rgba(15,15,15,0.08)]">
                  <span className="text-sm font-black text-[var(--muted)]">상대</span>
                  <strong className="text-[clamp(1.4rem,3vw,2.4rem)] font-black text-[var(--muted)]">입장 대기</strong>
                  <span className="rounded-md bg-[var(--panel)] px-3 py-2 text-center text-base font-black text-[var(--muted)]">링크 공유 필요</span>
                </div>
              )}
            </div>
            <p className="max-w-2xl text-center text-[clamp(1rem,2vw,1.4rem)] font-black text-[var(--muted)]">
              {gameState.players.every((player) => player.ready) && gameState.players.length === 2
                ? isHost
                  ? '모두 준비 완료. 방장이 게임 시작을 누르세요.'
                  : '모두 준비 완료. 방장이 시작을 누르는 중입니다.'
                : '두 이용자가 모두 준비 완료를 누른 뒤 방장이 시작합니다.'}
            </p>
          </div>
        ) : (
          <div className={joinClass('grid h-full min-h-0 auto-rows-fr grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-4', feedback === 'miss' && 'animate-[card-miss_260ms_ease-out]')} key={wrongPulse}>
            {gameState.slots.map((slot) => (
              <div className="grid min-h-[clamp(78px,12svh,128px)] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-[var(--line)] bg-white px-4 py-3 shadow-[0_2px_8px_rgba(15,15,15,0.09)]" key={slot.id}>
                <strong
                  className={joinClass(
                    'min-w-0 overflow-hidden font-black leading-tight [overflow-wrap:anywhere]',
                    slot.text.length > 36
                      ? 'line-clamp-4 text-[clamp(0.86rem,1.25vw,1.16rem)]'
                      : slot.text.length > 16
                        ? 'line-clamp-3 text-[clamp(0.98rem,1.55vw,1.45rem)]'
                        : 'line-clamp-2 text-[clamp(1.2rem,2vw,2rem)]',
                  )}
                  title={slot.text}
                >
                  {slot.text}
                </strong>
                <small className="text-[clamp(1.2rem,2vw,1.8rem)] font-black text-[var(--danger)]">{slot.damage}</small>
              </div>
            ))}
          </div>
        )}
      </section>

      <aside className={joinClass(panelClass, 'grid content-center gap-3 overflow-hidden p-3 lg:col-start-1 lg:row-start-3')}>
        <div className="flex items-center justify-center min-w-0">
          <strong className="truncate text-[clamp(1.45rem,2.4vw,2.55rem)] font-black leading-none">{me?.nickname ?? nickname}</strong>
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[clamp(0.72rem,1vw,0.875rem)] font-black">
          <span className="truncate rounded bg-[var(--panel)] px-2 py-1.5">입력 {typedCount}</span>
          <span className="truncate rounded bg-[var(--panel)] px-2 py-1.5">정확도 {accuracy.toFixed(1)}%</span>
          <span className="truncate rounded bg-[var(--panel)] px-2 py-1.5">피해 {totalDamage}</span>
          <span className="truncate rounded bg-[var(--panel)] px-2 py-1.5">선점 {lockedCount}</span>
        </div>
      </aside>

      <section className={joinClass(panelClass, 'grid min-h-[clamp(170px,25svh,260px)] min-w-0 gap-3 overflow-hidden lg:col-start-2 lg:col-span-2 lg:row-start-3 lg:min-h-0')}>
        <div className={joinClass('relative flex min-w-0 items-center gap-3 overflow-hidden', myStrike && 'animate-[hp-hit_220ms_ease-out]')}>
          <span className="shrink-0 text-[clamp(1.15rem,1.7vw,1.8rem)] font-black">내 HP</span>
          <strong className="text-[clamp(1.45rem,2.3vw,2.5rem)] font-black text-[var(--self-dark)]">{myHp}</strong>
          <div className="h-5 min-w-0 flex-1 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-white">
            <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--self),#d7f57a)] transition-[width] duration-300" style={{ width: `${myHpPercent}%` }} />
          </div>
          {myStrike && (
            <output key={myStrike.id} className="absolute right-6 top-5 animate-[damage-pop_650ms_ease-out] text-3xl font-black text-[var(--danger)]" aria-live="polite">
              -{myStrike.damage}
            </output>
          )}
        </div>

        {gameState.status === 'finished' ? (
          <div className="grid min-h-0 gap-3 overflow-y-auto">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['입력 수', typedCount],
                ['정확도', `${accuracy.toFixed(1)}%`],
                ['총 데미지', totalDamage],
                ['시간', `${clearSeconds.toFixed(1)}s`],
              ].map(([label, value]) => (
                <span className="rounded-md bg-[var(--panel)] px-3 py-2 font-black" key={label}>
                  <b className="block text-xl">{value}</b>
                  {label}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="relative grid min-w-0 min-h-0 gap-3 overflow-hidden">
            {gameState.status === 'waiting' ? (
              <div className="grid min-h-[clamp(86px,14svh,150px)] place-items-center rounded-lg bg-[var(--panel)] p-4 text-center text-[clamp(1.1rem,2.2vw,1.8rem)] font-black text-[var(--muted)]">
                준비를 눌러주세요
              </div>
            ) : (
              <label
                className={joinClass('grid min-w-0 rounded-lg p-3 sm:p-4', feedback === 'miss' && 'animate-[input-miss_260ms_ease-out] ring-2 ring-[var(--danger)]')}
                htmlFor="typing-input"
                key={`input-${wrongPulse}`}
              >
                <input
                  aria-label="문장 입력"
                  className="min-h-[clamp(52px,8svh,76px)] min-w-0 rounded-md border-2 border-[var(--line)] bg-white px-4 text-[clamp(1.05rem,2.1vw,1.8rem)] font-bold outline-none"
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

            {message && <p className="pr-0 font-black text-[var(--danger)] lg:pr-40">{message}</p>}
          </div>
        )}
      </section>
    </main>
  )
}
