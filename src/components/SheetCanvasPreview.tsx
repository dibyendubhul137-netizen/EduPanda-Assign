import { useEffect, useRef } from 'react';
import {
  ensureHandwritingFontsLoaded,
  loadDiagramImage,
  renderHandwrittenPageToCanvas,
} from '../services/handwritingRenderer';
import type { SavedDocument, SheetPage } from '../types';

interface SheetCanvasPreviewProps {
  page: SheetPage;
  doc: Pick<
    SavedDocument,
    | 'inkStyle'
    | 'paperStyle'
    | 'fontId'
    | 'showPageNumbers'
    | 'showOptionalHeader'
    | 'studentHeaderLine'
    | 'organicSlant'
    | 'lineSpacing'
    | 'photoFeel'
    | 'sheetLayout'
    | 'highlightKeywords'
  >;
  className?: string;
}

export function SheetCanvasPreview({ page, doc, className = '' }: SheetCanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const {
    inkStyle,
    paperStyle,
    fontId,
    showPageNumbers,
    showOptionalHeader,
    studentHeaderLine,
    organicSlant,
    lineSpacing,
    photoFeel,
    sheetLayout,
    highlightKeywords,
  } = doc;

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const [, diagImg] = await Promise.all([
        ensureHandwritingFontsLoaded(fontId),
        loadDiagramImage(page.diagramImageUrl),
      ]);
      if (cancelled || !canvasRef.current) return;
      renderHandwrittenPageToCanvas(
        canvasRef.current,
        page,
        {
          inkStyle,
          paperStyle,
          fontId,
          showPageNumbers,
          showOptionalHeader,
          studentHeaderLine,
          organicSlant,
          lineSpacing,
          photoFeel,
          sheetLayout,
          highlightKeywords,
        },
        diagImg,
      );
    };
    void draw();
    return () => {
      cancelled = true;
    };
  }, [
    page,
    inkStyle,
    paperStyle,
    fontId,
    showPageNumbers,
    showOptionalHeader,
    studentHeaderLine,
    organicSlant,
    lineSpacing,
    photoFeel,
    sheetLayout,
    highlightKeywords,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className={`w-full h-auto block rounded-xl shadow-[0_12px_32px_rgba(15,23,42,0.14)] border border-stone-200/90 bg-white ${className}`}
    />
  );
}
