import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { formatRupeesInWords } from '../../../../core/money'
import styles from './AmountHover.module.css'

type TipPoint = { top: number; left: number; place: 'above' | 'below' }

type AmountHoverProps = {
  paisa: number | null | undefined
  className?: string
  block?: boolean
  children: ReactNode
}

/** Hover target that shows an amount in lakh/crore words. */
export function AmountHover({
  paisa,
  className,
  block = false,
  children
}: AmountHoverProps): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  const [tip, setTip] = useState<TipPoint | null>(null)
  const words = paisa == null ? null : formatRupeesInWords(paisa)

  function show(): void {
    if (words == null) return
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const place = rect.top < 56 ? 'below' : 'above'
    setTip({
      top: place === 'above' ? rect.top - 8 : rect.bottom + 8,
      left: Math.min(Math.max(rect.left + rect.width / 2, 88), window.innerWidth - 88),
      place
    })
  }

  function hide(): void {
    setTip(null)
  }

  useEffect(() => {
    if (!tip) return
    function onReposition(): void {
      hide()
    }
    window.addEventListener('scroll', onReposition, true)
    window.addEventListener('resize', onReposition)
    return () => {
      window.removeEventListener('scroll', onReposition, true)
      window.removeEventListener('resize', onReposition)
    }
  }, [tip])

  return (
    <>
      <span
        ref={ref}
        className={[styles.target, block ? styles.block : null, className]
          .filter(Boolean)
          .join(' ')}
        onMouseEnter={show}
        onMouseLeave={hide}
      >
        {children}
      </span>
      {tip && words
        ? createPortal(
            <div
              className={
                tip.place === 'above' ? styles.tooltip : `${styles.tooltip} ${styles.below}`
              }
              style={{ top: tip.top, left: tip.left }}
              role="tooltip"
            >
              {words}
            </div>,
            document.body
          )
        : null}
    </>
  )
}
