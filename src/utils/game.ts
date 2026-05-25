import { MAX_HP } from '../constants'
import type { GameState } from '../types'

// 타이핑 통계에 포함할 실제 입력 키만 고른다.
export function isTrackedKey(key: string) {
  return key.length === 1 || key === 'Backspace' || key === 'Delete'
}

// 현재 소켓 ID를 기준으로 내 플레이어와 상대 플레이어를 분리한다.
export function getPlayerPair(state: GameState | null, socketId: string | undefined) {
  const me = state?.players.find((player) => player.socketId === socketId)
  const opponent = state?.players.find((player) => player.socketId !== socketId)

  return { me, opponent }
}

// HP 값을 0~100% 사이의 프로그레스 바 너비로 변환한다.
export function getHpPercent(hp: number) {
  return Math.max(0, (hp / MAX_HP) * 100)
}

// 상대 HP 비율에 따라 간단한 전투 상태 문구를 만든다.
export function getThreatLabel(hpPercent: number) {
  if (hpPercent <= 0) return '격파'
  if (hpPercent <= 30) return '곧 쓰러짐'
  if (hpPercent <= 60) return '흔들리는 중'
  return '버티는 중'
}

// 전체 입력 수와 실수 수로 정확도를 계산한다.
export function getAccuracy(typedCount: number, mistakes: number) {
  return typedCount === 0 ? 100 : Math.max(0, ((typedCount - mistakes) / typedCount) * 100)
}
