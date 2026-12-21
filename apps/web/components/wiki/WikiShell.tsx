"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { TrangDuLieu } from "@/components/ui/data-view-toolbar";
import { mucCuaDuong, type MucBanDo } from "@/lib/khung/ban-do-menu";
import Search, { type SearchItem } from "@/components/marketing/Search";

/**
 * Vỏ của wiki: hàng đường dẫn + ô tìm wiki, rồi nội dung trong khung trang chung (`TrangDuLieu`, rộng như mọi khu).
 * Danh sách khu + mục con nằm ở menu app (CEO 21/12 gộp cột menu riêng của Wiki — hai cột menu chồng nhau ép nội dung
 * còn 791px). `menu` = đúng menu khu Wiki của app (`menuWiki()` ở server), dùng để dựng đường dẫn.
 */
export default function WikiShell({
  menu,
  searchIndex,
  children,
}: {
  menu: MucBanDo[];
  searchIndex: SearchItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const muc = mucCuaDuong(pathname, menu);
  const nhom = menu.find((g) => g.con?.some((c) => c === muc));
  const tongQuan = nhom?.con?.[0];
  const trang = muc && muc !== tongQuan && muc.href !== "/wiki" ? muc : null;

  return (
    <TrangDuLieu>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Breadcrumb className="min-w-0 flex-[1_1_16rem]">
          <BreadcrumbList>
            <BreadcrumbItem>
              {nhom ? <BreadcrumbLink asChild><Link href="/wiki">Wiki</Link></BreadcrumbLink> : <BreadcrumbPage>Wiki</BreadcrumbPage>}
            </BreadcrumbItem>
            {nhom && tongQuan?.href && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  {trang ? <BreadcrumbLink asChild><Link href={tongQuan.href}>{nhom.ten}</Link></BreadcrumbLink> : <BreadcrumbPage>{nhom.ten}</BreadcrumbPage>}
                </BreadcrumbItem>
              </>
            )}
            {trang && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{trang.ten}</BreadcrumbPage></BreadcrumbItem>
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
        <Search index={searchIndex} />
      </div>
      {children}
    </TrangDuLieu>
  );
}
