import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

type Props = { side: 'left' | 'right'; pageKey: string; label: string; children: ReactNode }

/** Isi yang lebih tinggi dari halaman tetap bisa digulir; tepi yang memudar menandakan masih ada lanjutannya. */
export function Panel({ side, pageKey, label, children }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [scrolls, setScrolls] = useState(false)
  const [more, setMore] = useState(false)

  const measure = () => {
    const { scrollHeight, clientHeight, scrollTop } = ref.current!
    setScrolls(scrollHeight > clientHeight + 1)
    setMore(scrollHeight - clientHeight - scrollTop > 1)
  }
  useLayoutEffect(() => { ref.current!.scrollTop = 0 }, [pageKey])
  // Bukan di setiap render: tanda meluap bisa mengubah tata letak, lalu saling memicu tanpa henti.
  useLayoutEffect(measure, [children])
  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref} className={side} data-more={more || undefined} onScroll={measure}
      {...(scrolls && { tabIndex: 0, role: 'group', 'aria-label': label })}
    >
      {children}
    </div>
  )
}
