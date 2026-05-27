import type { Feedback, Prompt } from '../../types'
import { joinClass } from '../../utils/className'

type PromptBoardProps = {
  feedback: Feedback
  slots: Prompt[]
  wrongPulse: number
}

function getPromptTextClass(text: string) {
  if (text.length > 36) {
    return 'line-clamp-4 text-[clamp(0.86rem,1.25vw,1.16rem)]'
  }

  if (text.length > 16) {
    return 'line-clamp-3 text-[clamp(0.98rem,1.55vw,1.45rem)]'
  }

  return 'line-clamp-2 text-[clamp(1.2rem,2vw,2rem)]'
}

export function PromptBoard({ feedback, slots, wrongPulse }: PromptBoardProps) {
  return (
    <div className={joinClass('grid h-full min-h-0 auto-rows-fr grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-4', feedback === 'miss' && 'animate-[card-miss_260ms_ease-out]')} key={wrongPulse}>
      {slots.map((slot) => (
        <div className="grid min-h-[clamp(78px,12svh,128px)] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-[var(--line)] bg-white px-4 py-3 shadow-[0_2px_8px_rgba(15,15,15,0.09)]" key={slot.id}>
          <strong className={joinClass('min-w-0 overflow-hidden font-black leading-tight [overflow-wrap:anywhere]', getPromptTextClass(slot.text))} title={slot.text}>
            {slot.text}
          </strong>
          <small className="text-[clamp(1.2rem,2vw,1.8rem)] font-black text-[var(--danger)]">{slot.damage}</small>
        </div>
      ))}
    </div>
  )
}
