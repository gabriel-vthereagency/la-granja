import { createContext, useContext, useEffect, useId, useRef, type ReactNode } from 'react'

/** The page's error, repeated inside the open sheet: behind it nobody would see it */
export const ErrorContext = createContext<string | null>(null)

interface SheetProps {
  title: string
  onClose: () => void
  children: ReactNode
  /** Buttons that stay in view while the content scrolls */
  footer?: ReactNode
}

/** A panel that comes up from the bottom, within reach of the thumb. */
export function Sheet({ title, onClose, children, footer }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const error = useContext(ErrorContext)

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="hoja"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="flex items-center gap-3 py-2 pr-2 pl-5">
        {/* The title takes the focus, so no phone keyboard opens uninvited */}
        <h2 id={titleId} tabIndex={-1} autoFocus className="flex-1 text-xl font-extrabold outline-none">
          {title}
        </h2>
        <button onClick={onClose} className="btn w-12 px-0 text-2xl" aria-label="Cerrar">
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
      {(footer || error) && (
        <div className="border-t border-linea px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {error && (
            <p role="alert" className="mb-3 font-semibold">
              {error}
            </p>
          )}
          {footer}
        </div>
      )}
    </dialog>
  )
}
