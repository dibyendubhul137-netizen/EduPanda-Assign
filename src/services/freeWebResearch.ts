import type { TaskTypeId } from '../data/educationCatalog';
import type { SheetPage, SlidePage } from '../types';
import { analyzeTopic } from './topicAnalyzer';

export interface DecodedPrompt {
  cleanTopic: string;
  searchQuery: string;
  wantsDiagram: boolean;
  keywords: string[];
}

export interface ResearchedTopicData {
  decoded: DecodedPrompt;
  articleTitle: string;
  summary: string;
  sections: Array<{ title: string; text: string }>;
  diagramUrls: string[];
  sourceUrl?: string;
  usedLiveWeb: boolean;
}

const FILLER_PREFIX =
  /^(write|make|create|prepare|generate|explain|give me|describe|draw|build|help me with|tell me|show me)\s+(an?|the|my|some)?\s*(detailed|short|long|complete|handwritten|neat|simple|full|real|good)?\s*(assignment|project|notes?|essay|practical|presentation|ppt|slides?|report|answer|chart|diagram|sketch|picture)?\s*(on|about|of|for|regarding|with)?\s*/i;

const INDIC_FILLERS =
  /\b(er\s+upore?|somporke|niye|banao|likhe\s*dao|likho|chobi|saho|ke\s+bare\s+mein|par|ka|ki|ke|ko|aur|wala|mein|se|hoto|kya|hai|please|plz|bro|sir|mam)\b/gi;

export function decodeStudentPrompt(rawTopic: string, subject: string): DecodedPrompt {
  const original = rawTopic.trim();
  const wantsDiagram =
    /diagram|label|draw|structure|anatomy|circuit|sketch|chart|flow|map|cycle|process|chobi|figure|fig/i.test(
      original,
    ) ||
    /biology|anatomy|physics|chemistry|electronics|electrical|geography|botany|zoology|pharma|nursing|medical/i.test(
      subject,
    );
  const stripped = original
    .replace(FILLER_PREFIX, '')
    .replace(INDIC_FILLERS, ' ')
    .replace(/\b(with\s+(a\s+)?(real|labelled|labeled|handwritten|hand[\s-]?drawn|colored|colour|ai)?\s*(diagram|picture|chart|photo|sketch|image))\b/gi, '')
    .replace(/\b(in\s+\d+\s+pages?|like\s+chatgpt|for\s+class\s+\d+|for\s+college|sem\s*\d+|unit\s*\d+)\b/gi, '')
    .replace(/[?!.,;:()[\]{}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanTopic = stripped.length >= 2 ? stripped : original || subject || 'Academic Topic';
  const stop = new Set(['the', 'and', 'for', 'with', 'into', 'from', 'that', 'this', 'its', 'are', 'was', 'about', 'what', 'how', 'why']);
  const keywords = Array.from(
    new Set(
      cleanTopic
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2 && !stop.has(w)),
    ),
  ).slice(0, 6);
  const searchQuery = keywords.length > 0 ? keywords.slice(0, 4).join(' ') : cleanTopic;
  return {
    cleanTopic,
    searchQuery,
    wantsDiagram,
    keywords,
  };
}

function capTitle(s: string): string {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

async function fetchJsonWithTimeout<T>(url: string, ms = 6500): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

interface WikiSearchRes {
  query?: { search?: Array<{ title: string; snippet?: string }> };
}
interface WikiExtractRes {
  query?: {
    pages?: Record<
      string,
      {
        title?: string;
        extract?: string;
        fullurl?: string;
        thumbnail?: { source?: string };
      }
    >;
  };
}
interface CommonsRes {
  query?: {
    pages?: Record<
      string,
      {
        title?: string;
        imageinfo?: Array<{
          url?: string;
          thumburl?: string;
          mime?: string;
          width?: number;
          height?: number;
        }>;
      }
    >;
  };
}

function splitWikiSections(extract: string): Array<{ title: string; text: string }> {
  const cleaned = extract.replace(/\r\n/g, '\n').trim();
  const out: Array<{ title: string; text: string }> = [];
  const headingRx = /^==\s*([^=]+?)\s*==$/gm;
  const skipTitles = /^(see also|references|external links|further reading|notes|bibliography|gallery|sources|footnotes|citations)$/i;

  const matches: Array<{ title: string; idx: number; end: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = headingRx.exec(cleaned)) !== null) {
    matches.push({ title: m[1].trim(), idx: m.index, end: m.index + m[0].length });
  }

  const intro = (matches.length > 0 ? cleaned.slice(0, matches[0].idx) : cleaned).trim();
  if (intro.length > 40) {
    out.push({ title: 'Introduction', text: intro });
  }

  for (let i = 0; i < matches.length; i++) {
    const title = matches[i].title.replace(/^=+\s*|\s*=+$/g, '').trim();
    if (skipTitles.test(title)) continue;
    const rawBody = cleaned
      .slice(matches[i].end, i + 1 < matches.length ? matches[i + 1].idx : cleaned.length)
      .replace(/^===+\s*([^=]+?)\s*===+$/gm, '\n$1:\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (rawBody.length > 55) {
      out.push({ title, text: rawBody });
    }
  }
  return out;
}

export function buildPollinationsSketchUrl(
  cleanTopic: string,
  subject: string,
  customPrompt?: string,
  seed = 42,
): string {
  const corePrompt = customPrompt?.trim()
    ? `${customPrompt.trim()}, hand-drawn colored pencil student notebook diagram on plain pure white background, crisp thin black ink pointer lines and clear readable English labels, zero watermark, zero logo, zero border`
    : `detailed hand-drawn colored pencil labeled educational textbook diagram of ${cleanTopic} (${subject || 'academic study'}) on plain pure white paper background, clear thin black ink leader lines and neat textbook labels, colorful realistic shading like a biology/science project notebook, no watermark, no logo, no frame`;
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(corePrompt)}?width=800&height=600&nologo=true&enhance=true&seed=${seed}`;
}

export async function fetchWikimediaDiagrams(
  decoded: DecodedPrompt,
  subject: string,
  customDiagramPrompt?: string,
  alternateTitles: string[] = [],
): Promise<string[]> {
  const queries = Array.from(
    new Set(
      [
        ...alternateTitles.map((t) => `${t} labeled diagram`),
        ...alternateTitles.map((t) => `${t} anatomy diagram`),
        `${decoded.cleanTopic} labeled diagram`,
        `${decoded.searchQuery} anatomy diagram`,
        `${decoded.searchQuery} diagram`,
      ].filter((q) => q.trim().length >= 5),
    ),
  ).slice(0, 4);

  const matchTokens = Array.from(
    new Set(
      [...decoded.keywords, ...alternateTitles.flatMap((t) => t.toLowerCase().split(/\s+/))]
        .map((w) => w.replace(/[^a-z0-9]/g, ''))
        .filter((w) => w.length >= 4 && !/^(anatomy|morphology|structure|diagram|labeled|labelled|system|function|introduction|explain|science|biology|zoology|botany|physics|chemistry|project|model|study|with|from|about|class)$/.test(w)),
    ),
  );
  // Friendly synonym boost (e.g. cockroach <-> roach/periplaneta)
  const extraTokens: string[] = [];
  if (matchTokens.some((t) => t.includes('cockroach'))) extraTokens.push('roach', 'periplaneta', 'blattodea');
  if (matchTokens.some((t) => t.includes('heart'))) extraTokens.push('cardiac', 'atrium', 'ventricle');
  if (matchTokens.some((t) => t.includes('flower'))) extraTokens.push('floral', 'petal', 'pistil');
  const requiredTokens = [...matchTokens, ...extraTokens];

  const badTitle =
    /logo|icon|flag|coat[_ ]of[_ ]arms|seal|stamp|portrait|signature|book[_ ]cover|poster|plaque|memorial|text-?book|textbook|entomology|honey\s*bee|vivisection|genitalia/i;

  const foundItems: Array<{ url: string; score: number }> = [];
  const seen = new Set<string>();

  for (const qText of queries) {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(qText)}&gsrlimit=12&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960&format=json&origin=*`;
    const data = await fetchJsonWithTimeout<CommonsRes>(url, 7000);
    if (!data?.query?.pages) continue;

    for (const item of Object.values(data.query.pages)) {
      const title = item.title || '';
      const low = title.toLowerCase();
      if (badTitle.test(title)) continue;
      const info = item.imageinfo?.[0];
      if (!info) continue;
      const mime = info.mime || '';
      // STRICTLY real images/SVGs — NEVER PDF book pages!
      if (!/^image\/(png|jpeg|svg\+xml)$/i.test(mime)) continue;
      if ((info.width || 0) < 280 || (info.height || 0) < 200) continue;

      // STRICT RELEVANCE GATE: filename MUST mention the real topic (e.g. cockroach/periplaneta)!
      const matchedCount = requiredTokens.filter((tok) => low.includes(tok)).length;
      if (requiredTokens.length > 0 && matchedCount === 0) continue;

      const chosen = info.thumburl || (mime !== 'image/svg+xml' ? info.url : '');
      if (!chosen || seen.has(chosen)) continue;
      seen.add(chosen);

      let score = matchedCount * 6;
      if (/labeled|labelled|diagram/.test(low)) score += 10;
      if (/anatomy|morphology|structure|cycle|circuit|chart|schema/.test(low)) score += 6;
      if (/\.svg$/i.test(title)) score += 5;
      if (/\.png$/i.test(title)) score += 3;
      if (/practical/.test(low)) score += 4;
      foundItems.push({ url: chosen, score });
    }
    if (foundItems.length >= 6) break;
  }

  foundItems.sort((a, b) => b.score - a.score);
  const verifiedUrls = foundItems.slice(0, 5).map((x) => x.url);

  // Append AI Sketch strictly as optional backup (Swap Fig) — NEVER put hallucinated sketches ahead of verified textbook diagrams!
  const aiSketch = buildPollinationsSketchUrl(decoded.cleanTopic, subject, customDiagramPrompt, 77);
  return [...verifiedUrls, aiSketch];
}

export async function researchTopicOnline(
  rawTopic: string,
  subject: string,
  includeDiagram: boolean,
  onStep?: (stepLabel: string) => void,
): Promise<ResearchedTopicData> {
  const decoded = decodeStudentPrompt(rawTopic, subject);
  onStep?.(`Decoding prompt: "${decoded.cleanTopic}"…`);

  // Multi-strategy Wikipedia lookup (handles typos, conversational prompts, compound phrases)
  onStep?.('Searching live web facts…');
  const tryQueries = [
    decoded.cleanTopic,
    decoded.searchQuery,
    decoded.keywords.slice(0, 2).join(' '),
    decoded.keywords[0] || '',
  ].filter((q, idx, arr) => q.trim().length >= 2 && arr.indexOf(q) === idx);

  let bestTitle = '';
  for (const qText of tryQueries) {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(qText)}&srlimit=3&format=json&origin=*`;
    const searchData = await fetchJsonWithTimeout<WikiSearchRes>(searchUrl, 6000);
    if (searchData?.query?.search?.[0]?.title) {
      bestTitle = searchData.query.search[0].title;
      break;
    }
    const openRes = await fetchJsonWithTimeout<[string, string[]]>(
      `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(qText)}&limit=3&format=json&origin=*`,
      5000,
    );
    if (openRes?.[1]?.[0]) {
      bestTitle = openRes[1][0];
      break;
    }
  }

  let articleTitle = capTitle(decoded.cleanTopic);
  let summary = '';
  let sections: Array<{ title: string; text: string }> = [];
  let sourceUrl: string | undefined;

  if (bestTitle) {
    const extractUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(bestTitle)}&prop=extracts|info&explaintext=1&inprop=url&format=json&origin=*`;
    const extractData = await fetchJsonWithTimeout<WikiExtractRes>(extractUrl, 7500);
    const pageObj = extractData?.query?.pages ? Object.values(extractData.query.pages)[0] : undefined;
    if (pageObj?.extract && pageObj.extract.length > 80) {
      articleTitle = pageObj.title || bestTitle;
      sourceUrl = pageObj.fullurl;
      sections = splitWikiSections(pageObj.extract);
      summary = sections[0]?.text || pageObj.extract.slice(0, 600);
    }
  }

  let diagramUrls: string[] = [];
  if (includeDiagram) {
    onStep?.('Finding verified textbook diagram…');
    const altTitles = bestTitle && bestTitle.toLowerCase() !== decoded.cleanTopic.toLowerCase() ? [bestTitle] : [];
    diagramUrls = await fetchWikimediaDiagrams(decoded, subject, undefined, altTitles);
  }

  return {
    decoded,
    articleTitle,
    summary,
    sections,
    diagramUrls,
    sourceUrl,
    usedLiveWeb: sections.length > 0,
  };
}

function toNeatBullets(text: string, maxBullets = 6, maxSentenceLen = 175): string {
  const sentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 22 && !/^\{/.test(s) && !/^\[/.test(s));

  const picked: string[] = [];
  for (const s of sentences) {
    if (picked.length >= maxBullets) break;
    const clipped = s.length > maxSentenceLen ? `${s.slice(0, maxSentenceLen - 1).replace(/\s+\S*$/, '')}.` : s;
    picked.push(`- ${clipped}`);
  }
  return picked.join('\n');
}

function extractHighlightTerms(text: string, fallbackKeywords: string[]): string[] {
  const terms = new Set<string>();
  fallbackKeywords.slice(0, 3).forEach((kw) => terms.add(capTitle(kw)));
  const found = text.match(/\b[A-Z][a-zA-Z]{3,16}(?:\s+[A-Z][a-zA-Z]{2,14})?\b/g) || [];
  for (const f of found) {
    if (/^(The|This|That|These|Those|When|Where|Which|While|With|From|After|Before|During|Some|Many|Most|Each|Both|Also|However|Therefore)$/.test(f)) continue;
    terms.add(f);
    if (terms.size >= 8) break;
  }
  return Array.from(terms).slice(0, 8);
}

export function buildResearchedPages(input: {
  research: ResearchedTopicData;
  level: string;
  subject: string;
  taskType: TaskTypeId;
  pageCount: number;
  includeDiagrams: boolean;
}): { pages: SheetPage[]; analysisNote: string } {
  const { research, level, subject, taskType, pageCount, includeDiagrams } = input;
  const analysis = analyzeTopic(research.decoded.cleanTopic, subject, taskType);
  const count = Math.max(1, Math.min(20, pageCount));
  const pages: SheetPage[] = [];
  const primaryDiagram = includeDiagrams ? research.diagramUrls[0] : undefined;

  if (research.sections.length === 0) {
    return { pages: [], analysisNote: analysis.summaryNote };
  }

  // Page 1: Title + concise real Introduction + Primary real diagram + Key highlights (matches Ref #1!)
  const introText = research.sections[0]?.text || research.summary;
  const extraSections = research.sections.slice(1);
  const p1Bullets = toNeatBullets(introText, primaryDiagram ? 4 : 7, primaryDiagram ? 145 : 185);
  const firstExtra = extraSections[0];
  const p1Body = primaryDiagram
    ? `${p1Bullets}${firstExtra ? `\n\n${firstExtra.title.toUpperCase()}:\n${toNeatBullets(firstExtra.text, 3, 130)}` : ''}`
    : `${p1Bullets}${firstExtra ? `\n\n${firstExtra.title}:\n${toNeatBullets(firstExtra.text, 3, 165)}` : ''}`;

  pages.push({
    id: `web-${Date.now()}-1`,
    pageNumber: 1,
    heading: research.articleTitle,
    body: p1Body,
    diagram: primaryDiagram ? 'none' : includeDiagrams ? analysis.recommendedDiagram : 'none',
    diagramTitle: `Fig 1.1: ${research.articleTitle} Diagram`,
    diagramCaption: `Labeled Reference Diagram — ${research.articleTitle}`,
    diagramLabels: analysis.keyTerms.slice(0, 4),
    diagramImageUrl: primaryDiagram,
    diagramCandidates: research.diagramUrls,
    highlightTerms: extractHighlightTerms(p1Body, research.decoded.keywords),
  });

  // Remaining pages: STRICT sentence deduplication — NEVER repeat identical pages at the end!
  const usedSentences = new Set<string>();
  const addUniqueLines = (raw: string, maxBullets: number, maxLen = 175): string[] => {
    const sentences = raw
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 24 && !/^\{/.test(s) && !/^\[/.test(s));
    const picked: string[] = [];
    for (const s of sentences) {
      const sig = s.toLowerCase().slice(0, 60);
      if (usedSentences.has(sig)) continue;
      usedSentences.add(sig);
      const clipped = s.length > maxLen ? `${s.slice(0, maxLen - 1).replace(/\s+\S*$/, '')}.` : s;
      picked.push(`- ${clipped}`);
      if (picked.length >= maxBullets) break;
    }
    return picked;
  };
  // Seed usedSentences with what Page 1 already showed
  p1Body.split('\n').forEach((l) => {
    const cleaned = l.replace(/^[-•*]\s*/, '').trim().toLowerCase().slice(0, 60);
    if (cleaned.length > 15) usedSentences.add(cleaned);
  });

  const remainingSections = extraSections.slice(firstExtra ? 1 : 0);
  const uniqueFallbackBlocks: Array<{ heading: string; body: string }> = [
    {
      heading: 'Key Terminology & Definitions',
      body: `- Core Subject: ${research.articleTitle} (${subject || analysis.domainLabel}).\n- Key Concepts to Underline: ${analysis.keyTerms.join(', ')}.\n- Study Focus: Define each term in 1–2 crisp lines before explaining relationships.\n- Diagram Tip: Label all major parts cleanly on the right side with straight pencil lines.`,
    },
    {
      heading: 'Important Exam & Viva Questions',
      body: `- Q1. Define ${research.articleTitle} and state its primary significance.\n  Ans: Write the concise textbook definition and one real-world example.\n- Q2. List the main components or stages involved.\n  Ans: Highlight ${analysis.keyTerms.slice(0, 4).join(', ')} in neat bullet points.\n- Q3. Mention one precaution while studying or demonstrating this topic.\n  Ans: Verify measurements, labels, and terminology against standard references.`,
    },
    {
      heading: 'Applications & Practical Relevance',
      body: `- Academic Value: Essential topic for ${level} exams, practical files, and projects.\n- Real-World Link: Connects textbook theory to observable everyday systems.\n- Quick Comparison: Use a neat two-column table (Feature vs Function) for higher marks.\n- Revision Habit: Recap highlighted keywords before oral viva or unit tests.`,
    },
  ];
  let fallbackCursor = 0;

  for (let i = 1; i < count; i++) {
    const isLastSummary = i === count - 1 && count >= 3;
    const sec = remainingSections[i - 1];
    const diagUrl =
      includeDiagrams && i === 2 && research.diagramUrls[1] && !research.diagramUrls[1].includes('pollinations.ai')
        ? research.diagramUrls[1]
        : undefined;

    if (sec && !isLastSummary) {
      const uniqueLines = addUniqueLines(sec.text, diagUrl ? 5 : 8, 175);
      if (uniqueLines.length > 0) {
        const body = uniqueLines.join('\n');
        pages.push({
          id: `web-${Date.now()}-${i + 1}`,
          pageNumber: i + 1,
          heading: `${i + 1}. ${sec.title}`,
          body,
          diagram: 'none',
          diagramImageUrl: diagUrl,
          diagramCandidates: research.diagramUrls,
          diagramCaption: diagUrl ? `Fig ${i + 1}.1: ${sec.title}` : undefined,
          highlightTerms: extractHighlightTerms(body, research.decoded.keywords),
        });
        continue;
      }
    }

    if (isLastSummary) {
      const keyPoints = research.sections
        .slice(0, 5)
        .map((s) => `- ${s.title}: ${s.text.split(/(?<=[.!?])\s+/)[0]?.slice(0, 115) || 'Core concept.'}`)
        .join('\n');
      const body = `Key Takeaways:\n${keyPoints}\n\n${
        taskType === 'practical'
          ? 'Result:\nObservations and key principles match standard academic references.\n\n'
          : ''
      }References:\n- ${research.articleTitle} (${research.sourceUrl || 'Encyclopedia Reference'})\n- ${subject || analysis.domainLabel} Textbook (${level})`;
      pages.push({
        id: `web-${Date.now()}-${i + 1}`,
        pageNumber: i + 1,
        heading: `${i + 1}. Summary & References`,
        body,
        diagram: 'none',
        highlightTerms: extractHighlightTerms(body, research.decoded.keywords),
      });
    } else {
      const block = uniqueFallbackBlocks[fallbackCursor % uniqueFallbackBlocks.length];
      fallbackCursor += 1;
      pages.push({
        id: `web-${Date.now()}-${i + 1}`,
        pageNumber: i + 1,
        heading: `${i + 1}. ${block.heading}`,
        body: block.body,
        diagram: 'none',
        highlightTerms: extractHighlightTerms(block.body, research.decoded.keywords),
      });
    }
  }

  return {
    pages,
    analysisNote: `Live web research: "${research.articleTitle}" (${research.sections.length} real sections${research.diagramUrls.length > 0 ? `, ${research.diagramUrls.length} diagram option${research.diagramUrls.length > 1 ? 's' : ''}` : ''}).`,
  };
}

export function buildResearchedSlides(
  research: ResearchedTopicData,
  level: string,
  subject: string,
  slideCount: number,
): SlidePage[] {
  const count = Math.max(4, Math.min(12, slideCount));
  const slides: SlidePage[] = [
    {
      id: `sl-${Date.now()}-0`,
      title: research.articleTitle,
      subtitle: `${level} • ${subject || 'Presentation'}`,
      bullets: [research.summary.split(/(?<=[.!?])\s+/)[0]?.slice(0, 90) || 'Key concepts & overview'],
      notes: `Introduce ${research.articleTitle} clearly.`,
    },
  ];
  for (const sec of research.sections.slice(0, count - 2)) {
    const bullets = sec.text
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 20)
      .slice(0, 4)
      .map((s) => (s.length > 95 ? `${s.slice(0, 92).replace(/\s+\S*$/, '')}...` : s));
    if (bullets.length === 0) continue;
    slides.push({
      id: `sl-${Date.now()}-${slides.length}`,
      title: sec.title,
      bullets,
      notes: `Highlight key facts from ${sec.title}.`,
    });
    if (slides.length >= count - 1) break;
  }
  slides.push({
    id: `sl-${Date.now()}-end`,
    title: 'Thank You',
    subtitle: 'Questions & Discussion',
    bullets: [],
    notes: research.sourceUrl ? `Source: ${research.sourceUrl}` : 'Wrap up cleanly.',
  });
  return slides;
}
