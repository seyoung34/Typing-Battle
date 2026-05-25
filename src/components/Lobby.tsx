import type { RoomListItem } from '../types'

type LobbyProps = {
  createRoom: (nickname: string) => void
  isConnected: boolean
  joinRoom: (nickname: string, roomId: string) => void
  message: string
  nickname: string
  refreshRooms: () => void
  roomCode: string
  rooms: RoomListItem[]
  setNickname: (nickname: string) => void
  setRoomCode: (roomCode: string) => void
}

const boxClass = 'border-[3px] border-black bg-[#eeeeee] p-4'
const inputClass = 'h-12 w-full border-[3px] border-black bg-white px-3 text-base font-bold outline-none focus:bg-[#f8f8f8]'
const buttonClass = 'h-12 border-[3px] border-black bg-white px-4 text-base font-bold hover:bg-[#dddddd] disabled:cursor-not-allowed disabled:border-[#999999] disabled:text-[#999999]'

export function Lobby({
  createRoom,
  isConnected,
  joinRoom,
  message,
  nickname,
  refreshRooms,
  roomCode,
  rooms,
  setNickname,
  setRoomCode,
}: LobbyProps) {
  return (
    <main className="grid min-h-[100svh] place-items-center bg-white p-4 text-black">
      <section className="grid w-full max-w-5xl gap-5 border-[3px] border-black bg-white p-5 md:grid-cols-[1fr_1.1fr]">
        <div className={boxClass}>
          <p className="mb-8 text-lg font-bold">{isConnected ? '서버 연결됨' : '서버 연결 중'}</p>
          <h1 className="mb-5 text-4xl font-bold md:text-5xl">타이핑 듀얼</h1>
          <p className="text-lg leading-8">
            방을 만들거나 열린 방에 들어가서 같은 문장 보드로 1대1 대전을 진행합니다.
          </p>
        </div>

        <div className="grid gap-4">
          <label className="grid gap-2">
            <span className="text-lg font-bold">닉네임</span>
            <input
              className={inputClass}
              maxLength={16}
              onChange={(event) => setNickname(event.target.value)}
              value={nickname}
            />
          </label>

          <div className={boxClass}>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
              <button className={buttonClass} disabled={!isConnected} onClick={() => createRoom(nickname)} type="button">
                방 만들기
              </button>
              <button
                className={buttonClass}
                disabled={!roomCode || !isConnected}
                onClick={() => joinRoom(nickname, roomCode)}
                type="button"
              >
                코드로 입장
              </button>
            </div>
            <label className="mt-4 grid gap-2">
              <span className="font-bold">방 코드</span>
              <input
                className={inputClass}
                onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
                placeholder="ABC123"
                value={roomCode}
              />
            </label>
          </div>

          <div className={boxClass}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <strong className="text-xl">열린 방</strong>
              <button className="border-2 border-black bg-white px-3 py-1 font-bold hover:bg-[#dddddd]" onClick={refreshRooms} type="button">
                새로고침
              </button>
            </div>
            {rooms.length === 0 ? (
              <p className="border-2 border-dashed border-black bg-white p-5 text-center font-bold text-[#666666]">
                입장 가능한 방이 없습니다.
              </p>
            ) : (
              <div className="grid max-h-60 gap-2 overflow-y-auto">
                {rooms.map((room) => (
                  <button
                    className="grid grid-cols-[80px_minmax(0,1fr)_40px] items-center gap-3 border-2 border-black bg-white p-3 text-left hover:bg-[#dddddd]"
                    key={room.id}
                    onClick={() => joinRoom(nickname, room.id)}
                    type="button"
                  >
                    <span className="font-bold">{room.id}</span>
                    <strong className="truncate">{room.players[0]?.nickname ?? '대기 중'}</strong>
                    <small className="font-bold">{room.playerCount}/2</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          {message && <p className="border-[3px] border-black bg-white p-3 font-bold">{message}</p>}
        </div>
      </section>
    </main>
  )
}
