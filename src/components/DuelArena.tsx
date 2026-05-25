import { useRef } from 'react'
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
  startedAt: React.MutableRefObject<number>
  submitText: (text: string) => void
  totalDamage: number
  typedCount: number
  wrongPulse: number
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

  // 입력창의 값을 읽어 서버에 제출한다. 정답/선점 판정은 서버에서만 수행한다.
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
    <main className="arena duel-layout">
      <aside className="side-card room-info-card">
        <span>방 정보</span>
        <strong>{gameState.id}</strong>
        <small>{gameState.players.length}/2명</small>
        <small>{gameState.status === 'playing' ? '대전 중' : gameState.status === 'countdown' ? '시작 대기' : '준비 대기'}</small>
        <div className="ready-list room-ready-list">
          {gameState.players.map((player) => (
            <span className={player.ready ? 'ready' : ''} key={player.socketId}>
              {player.nickname} {player.ready ? '준비완료' : '대기'}
            </span>
          ))}
        </div>
      </aside>

      <section className={`opponent-hp-card ${opponentStrike ? 'is-hit' : ''}`} aria-label="상대 HP">
        <div className="duel-hp-title">
          <span>상대방 HP</span>
          <strong>{opponentHp}</strong>
        </div>
        <div className="hp-track">
          <div className="hp-fill opponent" style={{ width: `${opponentHpPercent}%` }} />
        </div>
        <small>{getThreatLabel(opponentHpPercent)}</small>
        {opponentStrike && (
          <output key={opponentStrike.id} className="damage-pop" aria-live="polite">
            {opponentStrike.label} -{opponentStrike.damage}
          </output>
        )}
      </section>

      <aside className="side-card opponent-info-card">
        <span>상대방 정보</span>
        <strong>{opponent?.nickname ?? '상대 대기'}</strong>
        <small>HP {opponentHp}</small>
        <small>{opponent?.ready ? '준비 완료' : '대기 중'}</small>
      </aside>

      <section className="prompt-board prompt-board-main">
        <div className="prompt-header">
          <span>문장 보드</span>
          <strong>
            {gameState.status === 'countdown'
              ? `${gameState.countdown}`
              : gameState.status === 'waiting'
                ? '준비 완료를 눌러주세요'
                : '엔터를 눌러 판정'}
          </strong>
        </div>

        {gameState.status === 'countdown' && (
          <div className="countdown-display">{gameState.countdown ?? '시작'}</div>
        )}

        <div className={`prompt-grid ${feedback === 'miss' ? 'has-miss' : ''}`} key={wrongPulse}>
          {gameState.slots.map((slot) => (
            <div className={`prompt-card ${feedback === 'miss' ? 'miss' : 'idle'}`} key={slot.id}>
              <strong>{slot.text}</strong>
              <small>{damageByTier[slot.tier] + Math.floor(slot.text.length / 4)}</small>
            </div>
          ))}
        </div>
      </section>

      <aside className="side-card my-info-card">
        <span>내 정보</span>
        <strong>{me?.nickname ?? nickname}</strong>
        <small>HP {myHp}</small>
        <small>{me?.ready ? '준비 완료' : '대기 중'}</small>
        <div className="info-stats">
          <span>입력 {typedCount}</span>
          <span>정확도 {accuracy.toFixed(1)}%</span>
          <span>피해 {totalDamage}</span>
          <span>잠긴 문장 {lockedCount}</span>
        </div>
      </aside>

      <section className="my-control-card" aria-label="내 입력 영역">
        <div className={`my-hp-card ${myStrike ? 'is-hit' : ''}`}>
          <div className="duel-hp-title">
            <span>내 HP</span>
            <strong>{myHp}</strong>
          </div>
          <div className="hp-track">
            <div className="hp-fill mine" style={{ width: `${myHpPercent}%` }} />
          </div>
          {myStrike && (
            <output key={myStrike.id} className="damage-pop mine-pop" aria-live="polite">
              {myStrike.label} -{myStrike.damage}
            </output>
          )}
        </div>

        {gameState.status === 'finished' ? (
          <div className="result-panel compact-result">
            <p className="eyebrow">{didWin ? '승리' : '패배'}</p>
            <h1>{winner?.nickname ?? '승자'} 승</h1>
            <div className="result-grid">
              <span>
                <b>{typedCount}</b>
                입력 수
              </span>
              <span>
                <b>{accuracy.toFixed(1)}%</b>
                정확도
              </span>
              <span>
                <b>{totalDamage}</b>
                총 데미지
              </span>
              <span>
                <b>{clearSeconds.toFixed(1)}s</b>
                시간
              </span>
            </div>
            <div className="result-actions">
              <button className="primary-action" type="button" onClick={readyGame}>
                다시 준비하기
              </button>
              <button className="secondary-action" type="button" onClick={leaveRoom}>
                로비로
              </button>
            </div>
          </div>
        ) : (
          <div className="typing-panel input-card">
            {gameState.status === 'waiting' ? (
              <div className="waiting-input-note">오른쪽 아래에서 준비를 눌러주세요.</div>
            ) : (
              <div className="input-console">
                <label className={`input-shell ${feedback}`} htmlFor="typing-input" key={`input-${wrongPulse}`}>
                  <span>{feedback === 'miss' ? '일치 실패 - 다시 입력' : '내 입력 창'}</span>
                  <input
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
                    placeholder={gameState.status === 'playing' ? '보드의 문장 중 하나를 입력하고 Enter' : '곧 시작합니다'}
                    ref={inputRef}
                    spellCheck={false}
                  />
                </label>
              </div>
            )}

            <div className="bottom-actions">
              {gameState.status === 'waiting' && (
                <button className="primary-action compact" disabled={!canReady} onClick={me?.ready ? cancelReady : readyGame} type="button">
                  {me?.ready ? '준비 취소' : '준비'}
                </button>
              )}
              <button className="secondary-action compact" onClick={leaveRoom} type="button">
                나가기
              </button>
            </div>
            {message && <p className="status-message">{message}</p>}
          </div>
        )}
      </section>
    </main>
  )
}
