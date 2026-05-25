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
    <main className="lobby">
      <section className="lobby-panel">
        <div className="lobby-heading">
          <span>{isConnected ? '서버 연결됨' : '서버 연결 중'}</span>
          <h1>타이핑 듀얼</h1>
          <p>방을 만들거나 열린 방에 들어가서 1:1로 상대 HP를 먼저 0으로 만드세요.</p>
        </div>

        <label className="lobby-field">
          <span>닉네임</span>
          <input maxLength={16} onChange={(event) => setNickname(event.target.value)} value={nickname} />
        </label>

        <div className="lobby-actions">
          <button className="primary-action" disabled={!isConnected} onClick={() => createRoom(nickname)} type="button">
            방 만들기
          </button>
          <label className="room-code-field">
            <span>방 코드</span>
            <input
              onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
              placeholder="ABC123"
              value={roomCode}
            />
          </label>
          <button
            className="secondary-action"
            disabled={!roomCode || !isConnected}
            onClick={() => joinRoom(nickname, roomCode)}
            type="button"
          >
            코드로 입장
          </button>
        </div>

        <div className="room-list">
          <div className="room-list-header">
            <strong>열린 방</strong>
            <button className="text-action" onClick={refreshRooms} type="button">
              새로고침
            </button>
          </div>
          {rooms.length === 0 ? (
            <p className="empty-room">입장 가능한 방이 없습니다.</p>
          ) : (
            rooms.map((room) => (
              <button className="room-row" key={room.id} onClick={() => joinRoom(nickname, room.id)} type="button">
                <span>{room.id}</span>
                <strong>{room.players[0]?.nickname ?? '대기 중'}</strong>
                <small>{room.playerCount}/2</small>
              </button>
            ))
          )}
        </div>

        {message && <p className="status-message">{message}</p>}
      </section>
    </main>
  )
}
