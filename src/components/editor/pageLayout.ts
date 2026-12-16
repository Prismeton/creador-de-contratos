import type { PageSize } from "@/types/database";

export interface PageGeometry {
  widthPx: number;
  heightPx: number;
  marginTopPx: number;
  marginBottomPx: number;
  marginXpx: number;
  contentHeightPx: number;
}

/**
 * Geometría de hoja en píxeles equivalente al PDF (96 DPI / 72 pt ≈ 1.3333x):
 * - A4: 595.28pt × 841.89pt -> 794px × 1123px
 * - LETTER: 612pt × 792pt -> 816px × 1056px
 * - Márgenes PDF: superior 42pt (56px), inferior 48pt (64px), laterales 42pt (56px)
 */
export function getPageGeometry(pageSize: PageSize): PageGeometry {
  const widthPx = pageSize === "A4" ? 794 : 816;
  const heightPx = pageSize === "A4" ? 1123 : 1056;
  const marginTopPx = 56;
  const marginBottomPx = 64;
  const marginXpx = 56;

  return {
    widthPx,
    heightPx,
    marginTopPx,
    marginBottomPx,
    marginXpx,
    contentHeightPx: heightPx - marginTopPx - marginBottomPx,
  };
}
