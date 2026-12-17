'use client'

import { useRouter } from 'next/navigation'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import {
  ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, MAU_CHUOI, type ChartConfig,
} from '@/components/ui/chart'
import { nhanThang } from '@/lib/tong-quan/dashboard'

type Dong = { [k: string]: string | number }
export type Chuoi = { key: string; ten: string }

const TRUC = { tickLine: false, axisLine: false, tickMargin: 8 } as const

/**
 * Cột chồng dùng chung cho dashboard (khuôn "Cột chồng" của DS Chart): màu theo THỨ TỰ chuỗi (`MAU_CHUOI`), khe 2 màu
 * nền giữa các khúc, chỉ khúc cuối bo 4. `ngang` = cột nằm (nhãn dài như mã máy ở trục dọc). `hrefMau` (chứa `{x}` = giá trị trục của
 * cột) → bấm cột mở trang đã lọc sẵn (vd Báo cáo lỗi của đúng máy / tháng đó). Chuỗi, không hàm: trang server truyền xuống.
 */
export function BieuDoCotChong({
  data, truc, chuoi, ngang = false, laThang = false, hrefMau, nhan,
}: {
  data: Dong[]; truc: string; chuoi: Chuoi[]; ngang?: boolean; laThang?: boolean
  hrefMau?: string; nhan: string
}) {
  const router = useRouter()
  const config = Object.fromEntries(chuoi.map((c, i) => [c.key, { label: c.ten, color: MAU_CHUOI[i % MAU_CHUOI.length] }])) satisfies ChartConfig
  const fmt = laThang ? (v: string) => nhanThang(v) : undefined
  const caoNgang = Math.max(160, data.length * 32 + 48)
  return (
    <ChartContainer
      config={config}
      className="aspect-auto w-full"
      style={{ height: ngang ? caoNgang : 240 }}
      role="img"
      aria-label={nhan}
    >
      <BarChart data={data} layout={ngang ? 'vertical' : 'horizontal'} margin={{ left: 4, right: 12 }}>
        <CartesianGrid vertical={ngang} horizontal={!ngang} />
        {ngang ? (
          <>
            <XAxis type="number" allowDecimals={false} {...TRUC} />
            <YAxis type="category" dataKey={truc} width={120} {...TRUC} />
          </>
        ) : (
          <>
            <XAxis dataKey={truc} tickFormatter={fmt} {...TRUC} />
            <YAxis allowDecimals={false} width={32} {...TRUC} />
          </>
        )}
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent labelFormatter={laThang ? (v) => nhanThang(String(v)) : undefined} />}
        />
        {chuoi.length > 1 && (
          <ChartLegend itemSorter={null} content={<ChartLegendContent className="flex-wrap gap-x-4 gap-y-1" />} />
        )}
        {chuoi.map((c, i) => (
          <Bar
            key={c.key}
            dataKey={c.key}
            stackId="a"
            fill={`var(--color-${c.key})`}
            stroke="var(--background)"
            strokeWidth={chuoi.length > 1 ? 2 : 0}
            radius={i === chuoi.length - 1 ? (ngang ? [0, 4, 4, 0] : [4, 4, 0, 0]) : 0}
            className={hrefMau ? 'cursor-pointer' : undefined}
            onClick={hrefMau ? (d) => router.push(hrefMau.replaceAll('{x}', encodeURIComponent(String((d as { payload: Dong }).payload[truc])))) : undefined}
          />
        ))}
      </BarChart>
    </ChartContainer>
  )
}
