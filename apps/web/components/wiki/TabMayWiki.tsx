"use client";

import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { TabMay } from "@/lib/wiki/kieu";

/** Hàng tab của trang máy. Tab gắn đường link; tab có hai trang ("Được nói gì") thì thêm nút chuyển nhỏ bên trong. */
export function TabMayWiki({ tab, children }: { tab: TabMay[]; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const dang = tab.find((t) => t.trang.some((x) => x.href === pathname)) ?? tab[0];
  const trang = dang.trang.find((x) => x.href === pathname) ?? dang.trang[0];
  return (
    // manual: mũi tên chỉ dời focus, Enter mới mở — tự mở thì mỗi lần bấm mũi tên là một lần tải trang.
    <Tabs value={dang.ten} activationMode="manual" onValueChange={(v) => router.push(tab.find((t) => t.ten === v)!.trang[0].href)} className="mt-4">
      <TabsList variant="line" thuGon aria-label="Nội dung về máy">
        {tab.map((t) => <TabsTrigger key={t.ten} value={t.ten}>{t.ten}</TabsTrigger>)}
      </TabsList>
      <TabsContent value={dang.ten} className="pt-6">
        {dang.trang.length > 1 ? (
          <Tabs value={trang.href} activationMode="manual" onValueChange={(v) => router.push(v)}>
            <TabsList variant="segmented" aria-label={dang.ten}>
              {dang.trang.map((x) => <TabsTrigger key={x.href} value={x.href}>{x.ten}</TabsTrigger>)}
            </TabsList>
            <TabsContent value={trang.href} className="pt-6">{children}</TabsContent>
          </Tabs>
        ) : children}
      </TabsContent>
    </Tabs>
  );
}
