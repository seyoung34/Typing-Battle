import type { RoomListItem } from '../types'

type LobbyProps = {
  createRoom: (options: { maxHp: number; nickname: string; title: string }) => void
  isConnected: boolean
  joinRoom: (nickname: string, roomId: string) => void
  message: string
  nickname: string
  refreshRooms: () => void
  roomCode: string
  roomMaxHp: number
  roomTitle: string
  rooms: RoomListItem[]
  setNickname: (nickname: string) => void
  setRoomCode: (roomCode: string) => void
  setRoomMaxHp: (maxHp: number) => void
  setRoomTitle: (title: string) => void
}

const panelClass = 'rounded-lg border-2 border-[var(--ink)] bg-white/95 p-5 shadow-[6px_8px_0_rgba(15,15,15,0.16)]'
const inputClass =
  'h-12 w-full min-w-0 rounded-md border-2 border-[var(--line)] bg-[var(--panel)] px-4 text-base font-bold outline-none transition focus:border-[var(--ink)] focus:bg-white'
const buttonClass =
  'h-12 rounded-md border-2 border-[var(--ink)] bg-white px-4 text-base font-bold text-[var(--ink)] shadow-[3px_4px_0_rgba(15,15,15,0.14)] transition hover:-translate-y-0.5 hover:bg-[var(--panel)] disabled:cursor-not-allowed disabled:border-[var(--line)] disabled:text-[var(--muted)] disabled:shadow-none'

export function Lobby({
  createRoom,
  isConnected,
  joinRoom,
  message,
  nickname,
  refreshRooms,
  roomCode,
  roomMaxHp,
  roomTitle,
  rooms,
  setNickname,
  setRoomCode,
  setRoomMaxHp,
  setRoomTitle,
}: LobbyProps) {
  return (
    <main className="grid min-h-[100svh] place-items-center bg-[var(--paper)] p-4 text-[var(--ink)]">
      <section className="grid w-full max-w-6xl gap-5 md:grid-cols-[1fr_1.08fr]">
        <div className={panelClass}>
          <p className="mb-8 text-sm font-black text-[var(--danger)]">{isConnected ? '서버 연결됨' : '서버 연결 중'}</p>
          <h1 className="mb-5 text-[clamp(2.8rem,7vw,5.8rem)] font-black leading-[0.9] tracking-normal">타이핑 듀얼</h1>
          <p className="max-w-xl text-lg font-bold leading-8 text-[var(--muted)]">
            같은 문장 보드를 놓고 먼저 입력한 사람이 상대 HP를 깎는 1대1 타이핑 대전입니다.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-2 text-center text-sm font-black text-[var(--muted)]">
            <span className="rounded bg-[var(--panel)] px-2 py-2">공용 보드</span>
            <span className="rounded bg-[var(--panel)] px-2 py-2">선착순 판정</span>
            <span className="rounded bg-[var(--panel)] px-2 py-2">HP 100</span>
          </div>
        </div>

        <div className="grid gap-4">
          <label className="grid gap-2">
            <span className="text-lg font-black">닉네임</span>
            <input className={inputClass} maxLength={16} onChange={(event) => setNickname(event.target.value)} value={nickname} />
          </label>

          <div className={panelClass}>
            <div className="grid gap-3 mb-4 sm:grid-cols-[minmax(0,1fr)_140px]">
              <label className="grid gap-2">
                <span className="font-black">방 제목</span>
                <input
                  className={inputClass}
                  maxLength={24}
                  onChange={(event) => setRoomTitle(event.target.value)}
                  placeholder="한판 붙자"
                  value={roomTitle}
                />
              </label>
              <label className="grid gap-2">
                <span className="font-black">최대 HP</span>
                <input
                  className={inputClass}
                  max={300}
                  min={50}
                  onChange={(event) => setRoomMaxHp(Number(event.target.value))}
                  step={10}
                  type="number"
                  value={roomMaxHp}
                />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
              <button className={`${buttonClass} bg-[var(--ink)] text-[var(--ink)] hover:bg-[#2b2b2b]`} disabled={!isConnected} onClick={() => createRoom({ maxHp: roomMaxHp, nickname, title: roomTitle })} type="button">
                방 만들기
              </button>
              <button className={buttonClass} disabled={!roomCode || !isConnected} onClick={() => joinRoom(nickname, roomCode)} type="button">
                코드로 입장
              </button>
            </div>
            <label className="grid gap-2 mt-4">
              <span className="font-black">방 코드</span>
              <input className={inputClass} onChange={(event) => setRoomCode(event.target.value.toUpperCase())} placeholder="ABC123" value={roomCode} />
            </label>
          </div>

          <div className={panelClass}>
            <div className="flex items-center justify-between gap-3 mb-3">
              <strong className="text-xl font-black">열린 방</strong>
              <button className="rounded-md border-2 border-[var(--ink)] bg-white px-3 py-1 font-bold transition hover:bg-[var(--panel)]" onClick={refreshRooms} type="button">
                새로고침
              </button>
            </div>
            {rooms.length === 0 ? (
              <p className="rounded-md bg-[var(--panel)] p-5 text-center font-black text-[var(--muted)]">입장 가능한 방이 없습니다.</p>
            ) : (
              <div className="grid gap-2 pr-1 overflow-y-auto max-h-60">
                {rooms.map((room) => (
                  <button
                    className="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-[var(--line)] bg-white p-3 text-left shadow-[0_2px_8px_rgba(15,15,15,0.08)] transition hover:border-[var(--ink)]"
                    key={room.id}
                    onClick={() => joinRoom(nickname, room.id)}
                    type="button"
                  >
                    <span className="font-black">{room.id}</span>
                    <span className="grid min-w-0">
                      <strong className="truncate">{room.roomTitle || room.title || room.id}</strong>
                      <small className="truncate font-bold text-[var(--muted)]">
                        방장 {room.players.find((player) => player.socketId === room.hostId)?.nickname ?? room.players[0]?.nickname ?? '대기 중'}
                      </small>
                    </span>
                    <small className="whitespace-nowrap font-black text-[var(--muted)]">
                      {room.playerCount}/2 · HP {room.maxHp}
                    </small>
                  </button>
                ))}
              </div>
            )}
          </div>

          {message && <p className="rounded-lg border-2 border-[var(--ink)] bg-white p-3 font-black text-[var(--danger)] shadow-[3px_4px_0_rgba(15,15,15,0.14)]">{message}</p>}
        </div>
      </section>
    </main>
  )
}
