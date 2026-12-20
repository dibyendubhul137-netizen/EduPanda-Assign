import { saveAs } from 'file-saver';
import type { jsPDF } from 'jspdf';

interface AndroidSaverBridge {
  saveFile: (base64Data: string, filename: string, mimeType: string) => boolean;
}

function getNativeSaver(): AndroidSaverBridge | null {
  const w = window as unknown as { AndroidSaver?: AndroidSaverBridge };
  return w.AndroidSaver && typeof w.AndroidSaver.saveFile === 'function' ? w.AndroidSaver : null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode file'));
    reader.readAsDataURL(blob);
  });
}

export async function saveBlobAnywhere(blob: Blob, filename: string, mimeType: string): Promise<boolean> {
  const native = getNativeSaver();
  if (native) {
    try {
      const b64 = await blobToBase64(blob);
      const ok = native.saveFile(b64, filename, mimeType);
      if (ok) return true;
    } catch {
      // fall through
    }
  }
  saveAs(blob, filename);
  return true;
}

export async function savePdfAnywhere(pdf: jsPDF, filename: string): Promise<void> {
  const blob = pdf.output('blob');
  await saveBlobAnywhere(blob, filename, 'application/pdf');
}

export async function saveCanvasAnywhere(
  canvas: HTMLCanvasElement,
  filename: string,
  format: 'png' | 'jpg' = 'png',
): Promise<void> {
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), mime, 0.95));
  if (blob) await saveBlobAnywhere(blob, filename, mime);
}
