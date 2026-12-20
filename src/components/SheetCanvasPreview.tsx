import { useEffect, useRef } from 'react';
import { loadDnaGlyphPack } from '../services/handwritingDnaRenderer';
import { loadProfilesSync } from '../services/handwritingDnaStore';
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
    | 'dnaProfileId'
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
    dnaProfileId,
  } = doc;

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const dnaProfile = dnaProfileId
        ? loadProfilesSync().find((p) => p.id === dnaProfileId)
        : undefined;
      const [, diagImg, dnaPack] = await Promise.all([
        ensureHandwritingFontsLoaded(fontId),
        loadDiagramImage(page.diagramImageUrl),
        dnaProfile ? loadDnaGlyphPack(dnaProfile) : Promise.resolve(null),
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
          dnaProfileId,
        },
        diagImg,
        dnaPack,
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
    dnaProfileId,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className={`w-full h-auto block rounded-xl shadow-[0_12px_32px_rgba(15,23,42,0.14)] border border-stone-200/90 bg-white ${className}`}
    />
  );
}
