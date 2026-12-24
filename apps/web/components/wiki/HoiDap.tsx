'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

/** Một nhóm câu hỏi: hiện câu hỏi, bấm mới mở trả lời. Link `#q26-…` (ô tìm, link cũ) → tự mở đúng câu và cuộn tới. */
export function HoiDap({ cau }: { cau: { neo: string; hoi: string; dap: ReactNode }[] }) {
  const [mo, datMo] = useState<string[]>([])
  useEffect(() => {
    const theoNeo = () => {
      const neo = decodeURIComponent(window.location.hash.slice(1))
      if (!cau.some((c) => c.neo === neo)) return
      datMo((cu) => (cu.includes(neo) ? cu : [...cu, neo]))
      requestAnimationFrame(() => document.getElementById(neo)?.scrollIntoView({ block: 'start' }))
    }
    theoNeo()
    window.addEventListener('hashchange', theoNeo)
    return () => window.removeEventListener('hashchange', theoNeo)
  }, [cau])
  return (
    <Accordion type="multiple" value={mo} onValueChange={datMo} className="rounded-(--radius-xl) border border-solid border-(--border) px-4">
      {cau.map((c) => (
        <AccordionItem key={c.neo} value={c.neo} id={c.neo} className="scroll-mt-4">
          <AccordionTrigger className="py-3">{c.hoi}</AccordionTrigger>
          <AccordionContent>{c.dap}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
