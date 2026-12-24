"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react/ssr";
import { MucGiua } from "@/components/khung/DuongVe";
import { KhungTrangChiTiet } from "@/components/khung/TrangChiTiet";
import Search, { type SearchItem } from "@/components/marketing/Search";
import { Button } from "@/components/ui/button";
import { TrangDuLieu } from "@/components/ui/data-view-toolbar";

/** Một trang của Wiki + phòng chứa nó. Dựng ở server (`duongDanWiki()`), chỉ chữ và link. */
export type ChangWiki = { ten: string; href: string; phong: { nhan: string; href: string } };

const ChiMuc = createContext<SearchItem[]>([]);
/** Ô tìm của Wiki, đặt vào `PageHeader hanhDong` ở màn danh sách (cùng hàng tiêu đề như các bảng khác). */
export const OTimWiki = () => <Search index={useContext(ChiMuc)} />;

/**
 * Vỏ của wiki, theo đúng hai khuôn của app: trang chủ = chat Bắp phủ kín; màn phòng ban = `TrangDuLieu`, tiêu đề trên cùng, KHÔNG
 * đường dẫn; trang nội dung = `KhungTrangChiTiet`, thanh trên "‹ Phòng ban / Trang" như trang khách, ticket (CEO 22/12
 * "vị trí breadcrumb không thống nhất với các màn khác").
 */
export default function WikiShell({ chang, searchIndex, children }: {
  chang: ChangWiki[];
  searchIndex: SearchItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const o = chang
    .filter((c) => `${pathname}/`.startsWith(`${c.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  // Tab của máy là đường con của máy nhưng vẫn cùng một trang; trang con thật (một quy trình, một ca) → tên trang cha là link.
  const laTrang = !o || pathname === o.href || o.href.startsWith("/wiki/san-pham/");
  return (
    <ChiMuc.Provider value={searchIndex}>
      {o ? (
        <KhungTrangChiTiet
          ve={o.phong}
          nhanDs="bài"
          giua={laTrang ? undefined : <MucGiua href={o.href}>{o.ten}</MucGiua>}
          hienTai={laTrang ? o.ten : undefined}
          thaoTac={<>
            {/* Ô tìm cao 32, nút thao tác 28 → bù 2px mỗi bên để thanh vẫn cao 50 như trang khách. */}
            <div className="-my-0.5 [@media(max-width:640px)]:hidden"><OTimWiki /></div>
            {/* Điện thoại: thanh trên không đủ chỗ cho ô tìm → về trang chủ Wiki, ô tìm nằm đầu trang. */}
            <Button asChild variant="ghost" size="icon-sm" className="hidden [@media(max-width:640px)]:inline-flex">
              <Link href="/wiki" aria-label="Tìm trong wiki"><MagnifyingGlass aria-hidden="true" /></Link>
            </Button>
          </>}
        >
          {children}
        </KhungTrangChiTiet>
      ) : pathname === "/wiki" ? children : <TrangDuLieu>{children}</TrangDuLieu>}
    </ChiMuc.Provider>
  );
}
