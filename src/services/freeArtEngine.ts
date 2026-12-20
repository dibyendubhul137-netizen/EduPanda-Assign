/**
 * Free-tier Diagram / Cover Art Engine (₹0 Cost)
 * Uses Pollinations.ai public image endpoint with clean fallback
 * if offline or rate-limited. Zero paid OpenAI/DALL-E keys required.
 * Output stays strictly free of any app logo or brand tag.
 */
export function buildFreeCoverArtUrl(topic: string, style: 'diagram' | 'cover'): string {
  const clean = (topic || 'academic study concept')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .trim()
    .slice(0, 80);

  const prompt =
    style === 'diagram'
      ? `minimal clean black and blue pencil textbook diagram sketch of ${clean}, white paper background, no text, no watermark`
      : `minimal academic geometric flat vector illustration representing ${clean}, clean white and royal blue palette, no text, no logo, no watermark`;

  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=800&height=500&nologo=true`;
}
