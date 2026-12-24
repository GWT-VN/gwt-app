import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from "@/components/ui/table";
import type { ReactNode } from "react";
import type { Root, RootContent } from "mdast";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { HinhMinhHoa } from "../wiki/HinhMinhHoa";
import type { HinhBai } from "../../lib/wiki/kieu";
import { PROCESS_DOCS } from "../../lib/marketing/content";

/** Tên file quy trình (không đuôi, đã bỏ khoảng trắng thừa) → slug route. */
const PROCESS_BY_FILE = new Map(PROCESS_DOCS.map((d) => [d.file.trim(), d.slug]));

/**
 * File nguồn viết link theo đường dẫn repo (`../rules/x.md`, `./Ten-quy-trinh.md`) — đổi sang
 * route của wiki để bấm trong web không bị 404. Link không khớp thì giữ nguyên.
 *
 * Bảng quy trình lấy thẳng từ `PROCESS_DOCS`, KHÔNG chép tay từng tên file: thêm một quy trình
 * mới vào registry là link chéo giữa các file .md tự chạy, khỏi phải nhớ sửa thêm chỗ này.
 */
function rewriteHref(href?: string): string | undefined {
  if (!href) return href;
  const rule = href.match(/rules\/([a-z0-9_-]+)\.md$/i);
  if (rule) return `/wiki/marketing/luat/${rule[1]}`;

  // Tên file quy trình có dấu + khoảng trắng nên trong markdown thường bị mã hoá URL.
  let ten: string;
  try {
    ten = decodeURIComponent(href);
  } catch {
    ten = href; // href mã hoá hỏng — cứ dò theo bản thô.
  }
  const proc = ten.match(/([^/]+)\.md$/);
  if (proc) {
    const slug = PROCESS_BY_FILE.get(proc[1].trim());
    if (slug) return `/wiki/marketing/khung/quy-trinh/${slug}`;
  }
  return href;
}

/**
 * Slug của một tiêu đề — PHẢI khớp y hệt `slugTieuDe()` trong
 * tools/scripts/sync-wiki-sanpham.mjs.
 *
 * Script đó gỡ mấy thẻ neo `<a id="q26"></a>` trong PKB (react-markdown không hiểu HTML
 * thô nên in nguyên văn ra màn hình) và viết lại link mục lục sang slug tiêu đề. Hàm này
 * là đầu kia của giao kèo: nó đặt đúng cái `id` ấy lên thẻ heading. Lệch nhau là 144 link
 * mục lục Q1–Q40 trỏ vào hư không. Có test chốt: lib/wiki/wiki.test.ts.
 */
export function slugTieuDe(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Gom chữ trong cây con của heading để tạo slug (heading có thể chứa `**`, `code`…). */
function chuCua(node: ReactNode): string {
  if (node == null || node === false) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(chuCua).join("");
  if (typeof node === "object" && "props" in node) {
    return chuCua((node as { props: { children?: ReactNode } }).props.children);
  }
  return "";
}

// Một tiêu đề trang, giữ nguyên chữ và id neo của các tiêu đề trong tài liệu.
function motTieuDeChinh() {
  return (tree: Root) => {
    let chinh = tree.children.find((el) => el.type === "heading" && el.depth === 1);
    function doc(el: Root | RootContent) {
      if (el.type === "heading" && el.depth === 1) {
        chinh ??= el;
        if (el !== chinh) el.depth = 2;
      }
      if ("children" in el) el.children.forEach(doc);
    }
    doc(tree);
  };
}

/** Render markdown của `rules/*.md` và các trang wiki. Không cho HTML thô đi qua. */
export default function Markdown({ children, hinh }: {
  children: string;
  /** Hình chèn ngay dưới tiêu đề có id = `sau`. */
  hinh?: HinhBai[];
}) {
  // Heading tự mang `id` = slug của chính nó, để link `](#...)` trong tài liệu nhảy đúng chỗ.
  const heading = (Tag: "h1" | "h2" | "h3" | "h4") =>
    function H({ children }: { children?: ReactNode }) {
      const id = slugTieuDe(chuCua(children));
      const o = hinh?.filter((h) => h.sau === id) ?? [];
      return <><Tag id={id}>{children}</Tag>{o.length > 0 && <HinhMinhHoa hinh={o} />}</>;
    };

  return (
    <div className="prose">
      <ReactMarkdown
        // singleTilde tắt: "14~16 mm", "6~12 tháng" là khoảng số, không phải chữ gạch ngang.
        remarkPlugins={[[remarkGfm, { singleTilde: false }], motTieuDeChinh]}
        components={{
          h1: heading("h1"),
          h2: heading("h2"),
          h3: heading("h3"),
          h4: heading("h4"),
          input: ({ checked }) => <input type="checkbox" checked={checked === true} disabled aria-label={checked ? 'Đã đánh dấu' : 'Chưa đánh dấu'} />,
          // Bảng trong bài là chữ dài: ô DS mặc định `whitespace-nowrap` (bảng số liệu) → ở đây cho xuống dòng, căn trên.
          table: ({ children }) => (
            <TableWrap vien className="my-4" role="region" tabIndex={0} aria-label="Bảng trong tài liệu">
              <Table variant="thuong">{children}</Table>
            </TableWrap>
          ),
          thead: ({ children }) => <TableHeader>{children}</TableHeader>,
          tbody: ({ children }) => <TableBody>{children}</TableBody>,
          tr: ({ children }) => <TableRow>{children}</TableRow>,
          th: ({ children, style }) => <TableHead scope="col" className="py-2 whitespace-normal" style={style}>{children}</TableHead>,
          td: ({ children, style }) => <TableCell className="py-2 whitespace-normal align-top" style={style}>{children}</TableCell>,
          a: ({ href, children }) => {
            const to = rewriteHref(href);
            const external = to?.startsWith("http");
            return (
              <a href={to} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                {children}
              </a>
            );
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
