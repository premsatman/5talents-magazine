'use client'

import { useState } from 'react'

/** Copies the citation line. A button, because it is an action, not a link. */
export function CiteCopy({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className="pillar-cite__btn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setDone(true)
          setTimeout(() => setDone(false), 2000)
        } catch {
          /* Clipboard refused: the text is on the page to select by hand. */
        }
      }}
    >
      {done ? 'Copied' : 'Copy citation'}
    </button>
  )
}
