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

const panelClass = 'min-w-0 rounded-lg border-2 border-[var(--ink)] bg-white/95 p-4 shadow-[6px_8px_0_rgba(15,15,15,0.16)]'
const buttonClass =
  'rounded-md border-2 border-[var(--ink)] bg-white px-4 py-2 font-bold text-[var(--ink)] shadow-[3px_4px_0_rgba(15,15,15,0.14)] transition hover:-translate-y-0.5 hover:bg-[var(--panel)] active:translate-y-0 disabled:cursor-not-allowed disabled:border-[var(--line)] disabled:text-[var(--muted)] disabled:shadow-none'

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
  const showPromptSlots = gameState.status === 'playing'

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
    <main className="grid min-h-[100svh] bg-[var(--paper)] p-3 text-[var(--ink)] max-lg:auto-rows-auto max-lg:gap-4 lg:h-[100svh] lg:grid-cols-[minmax(210px,17vw)_minmax(0,1fr)_minmax(210px,17vw)] lg:grid-rows-[minmax(136px,0.75fr)_minmax(270px,1.5fr)_minmax(210px,1fr)] lg:gap-4 lg:overflow-hidden">
      <aside className={joinClass(panelClass, 'grid content-start gap-3 overflow-y-auto lg:col-start-1 lg:row-start-1')}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-black text-[var(--danger)]">방 정보</h2>
          <span className="rounded bg-[var(--panel)] px-3 py-1 text-sm font-black text-[var(--muted)]">{statusText(gameState.status)}</span>
        </div>
        <strong className="truncate text-[clamp(2rem,3vw,3.3rem)] font-black leading-none">{gameState.id}</strong>
        <div className="flex items-center justify-between gap-3 text-base font-black text-[var(--muted)]">
          <span>{gameState.players.length}/2명</span>
          <span>{gameState.status === 'waiting' ? '준비 대기' : statusText(gameState.status)}</span>
        </div>
        <div className="grid gap-2 text-sm">
          {gameState.players.map((player) => (
            <span className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded bg-[var(--panel)] px-3 py-1.5 font-bold text-[var(--muted)]" key={player.socketId}>
              <b className="truncate">{player.nickname}</b>
              <small>{player.ready ? '준비완료' : '대기'}</small>
            </span>
          ))}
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

      <aside className={joinClass(panelClass, 'grid content-start gap-3 overflow-y-auto lg:col-start-3 lg:row-start-1 pt-2')}>

        <h2 className="text-sm font-black text-[var(--danger)] ">상대방 정보</h2>
        <strong className="truncate text-[clamp(2rem,3vw,3.3rem)] font-black leading-none">{opponent?.nickname ?? '상대 대기'}</strong>
        <p className="font-bold text-[var(--muted)]">{opponent?.ready ? '준비 완료' : '대기 중'}</p>
      </aside>

      <section className={joinClass(panelClass, 'relative grid min-h-[clamp(280px,44svh,430px)] content-start gap-4 overflow-hidden lg:col-span-3 lg:row-start-2 lg:min-h-0')}>

        {gameState.status === 'finished' ? (
          <div className="grid min-h-0 place-items-center gap-4 overflow-hidden rounded-lg bg-[var(--panel)] p-[clamp(1rem,3vw,2rem)] text-center">
            <p className={`text-[clamp(2.2rem,7vw,5.5rem)] font-black leading-none ${didWin ? 'text-[var(--self-dark)]' : 'text-[var(--danger)]'}`}>{didWin ? '승리' : '패배'}</p>
            <strong className="text-[clamp(1.3rem,3vw,2.5rem)] font-black">{winner?.nickname ?? '승자'} 승</strong>
            <p className="max-w-2xl text-[clamp(1rem,2vw,1.45rem)] font-bold text-[var(--muted)]">아래 결과를 확인하고 다시 준비하거나 로비로 이동하세요.</p>
          </div>
        ) : !showPromptSlots ? (
          <div className="grid min-h-0 place-items-center gap-5 overflow-hidden rounded-lg bg-[var(--panel)] p-[clamp(1rem,3vw,2rem)]">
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
            {gameState.status === 'countdown' ? (
              <div className="animate-[countdown-pop_360ms_ease-out] text-center text-[clamp(4rem,15vw,9rem)] font-black leading-none">{gameState.countdown ?? '시작'}</div>
            ) : (
              <p className="max-w-2xl text-center text-[clamp(1rem,2vw,1.4rem)] font-black text-[var(--muted)]">두 이용자가 모두 준비 완료를 누르면 게임이 시작됩니다.</p>
            )}
          </div>
        ) : (
          <div className={joinClass('grid min-h-0 grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-4', feedback === 'miss' && 'animate-[card-miss_260ms_ease-out]')} key={wrongPulse}>
            {gameState.slots.map((slot) => (
              <div className="grid min-h-[clamp(64px,10svh,96px)] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-[var(--line)] bg-white px-4 py-3 shadow-[0_2px_8px_rgba(15,15,15,0.09)]" key={slot.id}>
                <strong className="truncate text-[clamp(1.2rem,2vw,2rem)] font-black">{slot.text}</strong>
                <small className="text-[clamp(1.2rem,2vw,1.8rem)] font-black text-[var(--danger)]">{damageByTier[slot.tier] + Math.floor(slot.text.length / 4)}</small>
              </div>
            ))}
          </div>
        )}
      </section>

      <aside className={joinClass(panelClass, 'grid content-center gap-4 overflow-y-auto lg:col-start-1 lg:row-start-3 ')}>
        <div className='flex items-center justify-center '>
          <strong className="truncate text-[clamp(2rem,3vw,3.3rem)] font-black leading-none">{me?.nickname ?? nickname}</strong>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm font-black">
          <span className="rounded bg-[var(--panel)] px-3 py-2">입력 {typedCount}</span>
          <span className="rounded bg-[var(--panel)] px-3 py-2">정확도 {accuracy.toFixed(1)}%</span>
          <span className="rounded bg-[var(--panel)] px-3 py-2">피해 {totalDamage}</span>
          <span className="rounded bg-[var(--panel)] px-3 py-2">선점 {lockedCount}</span>
        </div>
      </aside>

      <section className="grid min-h-[clamp(230px,32svh,330px)] min-w-0 gap-3 overflow-hidden lg:col-start-2 lg:col-span-2 lg:row-start-3 lg:min-h-0">
        <div className={joinClass(panelClass, 'relative flex min-w-0 items-center gap-4 overflow-hidden', myStrike && 'animate-[hp-hit_220ms_ease-out]')}>
          <span className="shrink-0 text-[clamp(1.5rem,2.2vw,2.6rem)] font-black">내 HP</span>
          <strong className="text-[clamp(2rem,3vw,3.3rem)] font-black text-[var(--self-dark)]">{myHp}</strong>
          <div className="h-6 min-w-0 flex-1 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-white">
            <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--self),#d7f57a)] transition-[width] duration-300" style={{ width: `${myHpPercent}%` }} />
          </div>
          {myStrike && (
            <output key={myStrike.id} className="absolute right-6 top-5 animate-[damage-pop_650ms_ease-out] text-3xl font-black text-[var(--danger)]" aria-live="polite">
              -{myStrike.damage}
            </output>
          )}
        </div>

        {gameState.status === 'finished' ? (
          <div className={joinClass(panelClass, 'grid min-h-0 gap-3 overflow-y-auto')}>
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
            <div className="flex flex-wrap justify-end gap-2">
              <button className={`${buttonClass} bg-[var(--ink)] text-white hover:bg-[#2b2b2b]`} type="button" onClick={readyGame}>
                다시 준비하기
              </button>
              <button className={buttonClass} type="button" onClick={leaveRoom}>
                로비로
              </button>
            </div>
          </div>
        ) : (
          <div className={joinClass(panelClass, 'relative grid min-h-0 min-w-0 gap-3 overflow-hidden')}>
            {gameState.status === 'waiting' ? (
              <div className="grid min-h-[clamp(86px,14svh,150px)] place-items-center rounded-lg bg-[var(--panel)] p-4 text-center text-[clamp(1.1rem,2.2vw,1.8rem)] font-black text-[var(--muted)]">
                준비를 눌러주세요
              </div>
            ) : (
              <label
                className={joinClass('grid min-w-0 gap-3 rounded-lg bg-[var(--panel)] p-3 sm:p-4', feedback === 'miss' && 'animate-[input-miss_260ms_ease-out] ring-2 ring-[var(--danger)]')}
                htmlFor="typing-input"
                key={`input-${wrongPulse}`}
              >
                <span className="text-[clamp(1.35rem,2.4vw,2.4rem)] font-black">{feedback === 'miss' ? '일치 실패' : '내 입력 창'}</span>
                <input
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

            <div className="flex flex-wrap justify-end gap-2 lg:absolute lg:bottom-4 lg:right-4">
              {gameState.status === 'waiting' && (
                <button className={`${buttonClass} bg-[var(--ink)]  hover:bg-[#2b2b2b]`} disabled={!canReady} onClick={me?.ready ? cancelReady : readyGame} type="button">
                  {me?.ready ? '준비 취소' : '준비'}
                </button>
              )}
              <button className={buttonClass} onClick={leaveRoom} type="button">
                나가기
              </button>
            </div>
            {message && <p className="pr-0 font-black text-[var(--danger)] lg:pr-40">{message}</p>}
          </div>
        )}
      </section>
    </main>
  )
}
