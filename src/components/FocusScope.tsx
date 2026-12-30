import { useLayoutEffect, useRef, type ReactNode } from 'react'

// Keep the workspace mounted (and its viewport intact) while a dialog is open.
export function FocusScope({ children, label }: { children: ReactNode; label: string }) {
  const wrap = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = wrap.current!
    const previous = document.activeElement as HTMLElement | null
    const background = el.previousElementSibling as HTMLElement
    background.inert = true
    const controls = () =>
      Array.from(
        el.querySelectorAll<HTMLElement>(
          'button,input,textarea,select,a[href],summary,[tabindex],[contenteditable=true]',
        ),
      ).filter(
        (x) =>
          x.tabIndex >= 0 &&
          !x.matches(':disabled') &&
          x.getClientRects().length > 0 &&
          getComputedStyle(x).visibility !== 'hidden',
      )
    const focus = () => (controls()[0] || el).focus({ preventScroll: true })
    if (!el.contains(document.activeElement)) {
      if (el.querySelector('.writing-desk')) el.focus({ preventScroll: true })
      else focus()
    }
    function trap(e: KeyboardEvent) {
      if (e.key !== 'Tab' || el.querySelector('dialog[open]')) return
      const all = controls()
      const i = all.indexOf(document.activeElement as HTMLElement)
      if (i < 0 || (e.shiftKey ? i === 0 : i === all.length - 1)) {
        e.preventDefault()
        ;((e.shiftKey ? all.at(-1) : all[0]) || el).focus()
      }
    }
    document.addEventListener('keydown', trap, true)
    return () => {
      document.removeEventListener('keydown', trap, true)
      background.inert = false
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])
  return (
    <div ref={wrap} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className="tk-dialog">
      {children}
    </div>
  )
}
