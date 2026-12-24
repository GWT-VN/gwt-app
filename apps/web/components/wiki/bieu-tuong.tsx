import {
  Article, Briefcase, Buildings, ChartLineUp, ChatCircleDots, ChatsCircle, Checks, Coins, FilmSlate, FolderOpen, Funnel, GraduationCap,
  Handshake, Heart, Lightbulb, MagnifyingGlass, Megaphone, Microphone, NotePencil, PenNib, Question, Scales, ShieldCheck, Star,
  Storefront, Trophy, UserFocus, UsersThree, VideoCamera, Wallet, Wrench, YoutubeLogo,
} from '@phosphor-icons/react/ssr'
import type { Icon } from '@phosphor-icons/react'

/** Hình cho thẻ chưa có tranh. Khoá = link trang hoặc mã khối (`nav.ts`); trang không khai thì lấy hình của khối. */
const HINH: Record<string, Icon> = {
  '/wiki/marketing/khung/5a': Funnel, '/wiki/marketing/khung/paast': Checks, '/wiki/marketing/khung/quy-trinh': VideoCamera,
  '/wiki/marketing/khung/seci': UsersThree, '/wiki/marketing/chuyen-gia-rewrite-brief': NotePencil,
  '/wiki/marketing/research-deep-dive': MagnifyingGlass, '/wiki/marketing/so-tay-viet-hook': PenNib,
  '/wiki/marketing/van-noi-anh-nhu': Microphone, '/wiki/kien-thuc-nen/kinh-nghiem-quay-dung': VideoCamera,
  '/wiki/marketing/khung/luat-sua': Scales, '/wiki/marketing/luat': ShieldCheck,
  '/wiki/marketing/du-lieu/phan-tich-video': ChartLineUp, '/wiki/marketing/du-lieu/phan-tich-sau': MagnifyingGlass,
  '/wiki/marketing/du-lieu/kho-hook': ChatCircleDots, '/wiki/marketing/du-lieu/video-ideas': Lightbulb,
  '/wiki/marketing/du-lieu/ads-results': Megaphone, '/wiki/marketing/kho-case': Trophy,
  '/wiki/marketing/phan-tich-kenh/bs-phuc': YoutubeLogo, '/wiki/kho-video/cach-to-chuc-kho': FolderOpen, 'kich-ban': FilmSlate,
  '/wiki/sales/training-sales-cskh': GraduationCap, '/wiki/sales/quy-trinh-ban-hang-loc-tong': Handshake, '/wiki/sales/tu-van-pancake': ChatsCircle,
  '/wiki/kien-thuc-nen/cac-lo-ngai-cua-khach-hang': Question, '/wiki/kien-thuc-nen/chan-dung-khach-hang-ge': UserFocus,
  '/wiki/kien-thuc-nen/insight-khach-hang': Heart, '/wiki/kien-thuc-nen/thi-truong': Storefront,
  '/wiki/cskh/training-ctv-fanpage': GraduationCap,
  '/wiki/cong-viec-chung/van-hoa-lam-viec': Star, '/wiki/cong-viec-chung/danh-muc-folder-drive': FolderOpen, '/wiki/cong-viec-chung/cong-cu-lam-viec': Wrench,
  '/wiki/tai-chinh/hoan-ung': Wallet, '/wiki/van-hanh/cong-viec-office': Briefcase,
  'van-hanh': Briefcase, 'tai-chinh': Coins, chung: Buildings,
}

/** Biểu tượng to đặt trên ô ảnh của `MediaCard`. */
export function bieuTuong(...khoa: string[]) {
  const I = khoa.map((k) => HINH[k]).find(Boolean) ?? Article
  return <I weight="duotone" aria-hidden="true" className="size-14" />
}
