import type { TaskTypeId } from '../data/educationCatalog';
import {
  buildResearchedPages,
  buildResearchedSlides,
  decodeStudentPrompt,
  fetchWikimediaDiagrams,
  researchTopicOnline,
} from './freeWebResearch';
import { analyzeTopic, buildDeepOfflinePages } from './topicAnalyzer';
import type {
  AISettings,
  CollegeLevel,
  SheetPage,
  SlidePage,
} from '../types';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function titleCase(str: string): string {
  return str
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function extractKeywords(topic: string): string[] {
  const stop = new Set([
    'a', 'an', 'the', 'of', 'for', 'in', 'on', 'to', 'and', 'or', 'with',
    'using', 'based', 'study', 'project', 'assignment', 'system', 'about',
    'how', 'what', 'is', 'are', 'by', 'from', 'into', 'on', 'explain',
  ]);
  const words = topic
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stop.has(w));
  const unique = Array.from(new Set(words));
  return unique.length > 0 ? unique.slice(0, 5) : ['concept', 'principle', 'method'];
}

export function getProviderLabel(settings: AISettings): string {
  if (settings.provider === 'gemini') return `Gemini (${settings.model || 'gemini-2.0-flash'})`;
  if (settings.provider === 'groq') return `Groq (${settings.model || 'llama-3.3-70b-versatile'})`;
  if (settings.provider === 'openrouter') return `OpenRouter (${settings.model.split('/').pop() || 'free'})`;
  if (settings.provider === 'ollama') return `Ollama (${settings.model || 'llama3.2'})`;
  return 'Offline Smart Engine';
}

async function callRemoteAI(prompt: string, systemPrompt: string, settings: AISettings): Promise<string> {
  if (settings.provider === 'offline-smart') {
    throw new Error('Offline engine active');
  }

  if (settings.provider === 'gemini') {
    if (!settings.apiKey.trim()) throw new Error('Gemini API key not configured.');
    const model = settings.model.trim() || 'gemini-2.0-flash';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.apiKey.trim())}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 4096 },
        }),
      },
    );
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!txt) throw new Error('Empty Gemini response');
    return String(txt);
  }

  if (settings.provider === 'groq' || settings.provider === 'openrouter') {
    if (!settings.apiKey.trim()) throw new Error('API key not configured.');
    const endpoint =
      settings.provider === 'groq'
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : 'https://openrouter.ai/api/v1/chat/completions';
    const model =
      settings.model.trim() ||
      (settings.provider === 'groq'
        ? 'llama-3.3-70b-versatile'
        : 'meta-llama/llama-3.3-70b-instruct:free');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
      }),
    });
    if (!res.ok) throw new Error(`${settings.provider} HTTP ${res.status}`);
    const data = await res.json();
    const txt = data?.choices?.[0]?.message?.content;
    if (!txt) throw new Error('Empty AI response');
    return String(txt);
  }

  // Ollama local
  const base = (settings.ollamaUrl || 'http://localhost:11434').replace(/\/$/, '');
  const res = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: settings.model.trim() || 'llama3.2',
      stream: false,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
  const data = await res.json();
  const txt = data?.message?.content;
  if (!txt) throw new Error('Empty Ollama response');
  return String(txt);
}

function safeParseJson<T>(raw: string): T | null {
  try {
    const clean = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    return JSON.parse(clean) as T;
  } catch {
    const m = raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]) as T;
    } catch {
      return null;
    }
  }
}

export async function generateHandwrittenPages(
  topic: string,
  level: CollegeLevel,
  subject: string,
  pageCount: number,
  includeDiagrams: boolean,
  settings: AISettings,
  taskType: TaskTypeId = 'assignment',
  onStep?: (stepLabel: string) => void,
): Promise<{
  pages: SheetPage[];
  engineUsed: string;
  notice?: string;
  analysisNote?: string;
  researchSources?: string[];
}> {
  const analysis = analyzeTopic(topic, subject, taskType);
  const fallback = buildDeepOfflinePages({
    topic,
    level,
    subject,
    taskType,
    pageCount,
    includeDiagrams,
    analysis,
  });

  // 1. Live Free Web Research (₹0 — Wikipedia facts + Wikimedia real labeled diagrams!)
  if (settings.provider === 'offline-smart' || !settings.apiKey.trim()) {
    const research = await researchTopicOnline(topic, subject, includeDiagrams, onStep);
    if (research.usedLiveWeb) {
      const built = buildResearchedPages({
        research,
        level,
        subject,
        taskType,
        pageCount,
        includeDiagrams,
      });
      if (built.pages.length > 0) {
        onStep?.('Rendering highlighted notebook sheets…');
        return {
          pages: built.pages,
          engineUsed: 'Live Web + Diagram Engine (₹0)',
          analysisNote: built.analysisNote,
          researchSources: research.sourceUrl ? [research.sourceUrl] : undefined,
        };
      }
    }
    return {
      pages: fallback,
      engineUsed: 'Smart Topic Analyzer (Offline ₹0)',
      analysisNote: `${analysis.summaryNote} (No internet match — used offline structure.)`,
    };
  }

  try {
    onStep?.(`Decoding prompt with ${getProviderLabel(settings)}…`);
    const systemPrompt =
      'You are an expert student assignment tutor & diagram planner. First decode the user prompt accurately (fixing typos or casual phrasing). Return STRICTLY valid JSON only, no markdown fences, no brand names or watermarks.';
    const prompt = `Student raw prompt: "${topic}"
Task type: ${taskType}. Subject: "${subject}". Level: "${level}".
Decode the exact real topic, design ONE detailed prompt for a hand-drawn colored-pencil textbook diagram, and write exactly ${pageCount} unique, accurate handwritten assignment pages (130-175 plain words each).
Return strictly JSON:
{
  "decodedTopic": "Clean exact topic title",
  "diagramPrompt": "Specific parts, arrows & labels to draw on white paper (e.g. Aorta, Superior Vena Cava, Left Ventricle...)",
  "pages": [
    {
      "heading": "1. Introduction",
      "body": "Plain text paragraphs and '- ' bullets with UPPERCASE labels like CHAMBERS: ... No markdown ** bold.",
      "diagram": "${includeDiagrams ? analysis.recommendedDiagram : 'none'}",
      "diagramTitle": "Fig 1.1: Labeled Diagram",
      "diagramLabels": ["Part 1", "Part 2", "Part 3", "Part 4"]
    }
  ]
}
Allowed diagram values: "none", "pipeline", "cycle", "layers", "compare". Do NOT include any app name, logo, or watermark text.`;

    const raw = await callRemoteAI(prompt, systemPrompt, settings);
    const parsed = safeParseJson<{
      decodedTopic?: string;
      diagramPrompt?: string;
      pages?: Partial<SheetPage>[];
    }>(raw);
    if (!parsed?.pages || parsed.pages.length === 0) {
      throw new Error('Could not parse AI pages response');
    }

    // Generate Option 1 = AI Hand-Drawn Diagram (via Pollinations) + Option 2 = Wikimedia backups!
    const cleanTitle = parsed.decodedTopic?.trim() || topic;
    let diagramUrls: string[] = [];
    if (includeDiagrams) {
      onStep?.('Generating AI hand-drawn diagram (Option 1) + Wikimedia backup…');
      const decoded = decodeStudentPrompt(cleanTitle, subject);
      diagramUrls = await fetchWikimediaDiagrams(decoded, subject, parsed.diagramPrompt);
    }

    const engineUsed = getProviderLabel(settings);
    const pages: SheetPage[] = parsed.pages.slice(0, pageCount).map((p, idx) => ({
      id: makeId('pg'),
      pageNumber: idx + 1,
      heading: p.heading || `${idx + 1}. Section`,
      body: (p.body || '').replace(/\*\*/g, ''),
      diagram: includeDiagrams && diagramUrls.length === 0 && p.diagram ? p.diagram : 'none',
      diagramTitle: p.diagramTitle || `Fig ${idx + 1}.1: ${cleanTitle}`,
      diagramCaption: idx === 0 ? `AI Hand-Drawn Diagram — ${cleanTitle}` : undefined,
      diagramLabels: Array.isArray(p.diagramLabels) ? p.diagramLabels.slice(0, 4) : undefined,
      diagramImageUrl: includeDiagrams && idx === 0 ? diagramUrls[0] : undefined,
      diagramCandidates: includeDiagrams ? diagramUrls : undefined,
    }));
    return {
      pages,
      engineUsed: `${engineUsed} + AI Diagram`,
      analysisNote: `AI decoded topic: "${cleanTitle}" (${diagramUrls.length} diagram option${diagramUrls.length === 1 ? '' : 's'}).`,
    };
  } catch (err) {
    return {
      pages: fallback,
      engineUsed: 'Smart Topic Analyzer (Fallback)',
      analysisNote: analysis.summaryNote,
      notice: `Live AI unavailable (${err instanceof Error ? err.message : 'error'}) — used local topic analyzer.`,
    };
  }
}

export async function regenerateSinglePage(
  topic: string,
  level: CollegeLevel,
  subject: string,
  page: SheetPage,
  includeDiagrams: boolean,
  settings: AISettings,
): Promise<{ page: SheetPage; engineUsed: string }> {
  const variations = [
    `Updated perspective on ${page.heading.replace(/^\d+\.\s*/, '')} for "${topic}".\n\nFocusing closely on clarity and exam readiness, this revised page highlights the core reasoning step by step:\n\n1. Start with the main definition clearly underlined.\n2. Relate the principle directly to a practical ${subject || 'classroom'} example.\n3. Verify intermediate assumptions to avoid common errors.\n4. Conclude with one concise summary takeaway.\n\nReview Note: Explaining each idea in simple student language makes this page easier to read and score full marks.`,
    `Alternative concise explanation — ${page.heading.replace(/^\d+\.\s*/, '')}\n\n${titleCase(topic)} brings together structured analysis and reliable execution at the ${level} level.\n\nKey Revision Points:\n- Core Concept: Understand why each step exists before memorizing formulas.\n- Practical Link: Connect classroom theory with observable real-world cases.\n- Common Pitfall: Never skip units, labels, or closing observations.\n- Quick Recap: Neat presentation paired with accurate reasoning yields the best results.`,
  ];

  const fallbackPage: SheetPage = {
    ...page,
    body: variations[page.pageNumber % variations.length],
    diagram: includeDiagrams && page.diagram !== 'none' ? page.diagram : includeDiagrams ? 'pipeline' : 'none',
    diagramTitle: page.diagramTitle || `Fig ${page.pageNumber}.1: Key Summary`,
    diagramLabels: page.diagramLabels || ['Concept', 'Method', 'Check', 'Result'],
  };

  if (settings.provider === 'offline-smart' || (settings.provider !== 'ollama' && !settings.apiKey.trim())) {
    return { page: fallbackPage, engineUsed: 'Offline Smart Engine' };
  }

  try {
    const raw = await callRemoteAI(
      `Rewrite page ${page.pageNumber} ("${page.heading}") of a ${level} assignment on "${topic}" (${subject}). Return ONLY JSON: {"heading":"...","body":"130-170 plain words with newlines and - bullets, no markdown **"}`,
      'You are a concise academic writer. Return valid JSON only.',
      settings,
    );
    const parsed = safeParseJson<{ heading?: string; body?: string }>(raw);
    if (!parsed?.body) throw new Error('Invalid JSON');
    return {
      page: {
        ...page,
        heading: parsed.heading || page.heading,
        body: parsed.body.replace(/\*\*/g, ''),
      },
      engineUsed: getProviderLabel(settings),
    };
  } catch {
    return { page: fallbackPage, engineUsed: 'Offline Smart Engine (Fallback)' };
  }
}

export async function generatePresentationSlides(
  topic: string,
  level: CollegeLevel,
  subject: string,
  slideCount: number,
  settings: AISettings,
): Promise<{ slides: SlidePage[]; engineUsed: string; notice?: string }> {
  const clean = titleCase(topic || 'Modern Engineering Systems');
  const kws = extractKeywords(clean);
  const count = Math.max(4, Math.min(12, slideCount));
  const pool: SlidePage[] = [
    {
      id: makeId('sl'),
      title: clean,
      subtitle: `${level} Presentation • ${subject || 'Seminar'}`,
      bullets: ['Core concepts, workflow, and real-world impact'],
      notes: 'Open with a brief hook introducing why this topic matters today.',
    },
    {
      id: makeId('sl'),
      title: 'Agenda & Overview',
      subtitle: 'Key topics covered',
      bullets: [
        `Background & importance of ${clean}`,
        'Core working mechanism & architecture',
        'Advantages, limitations & applications',
        'Conclusion & open Q&A discussion',
      ],
      notes: 'Give a crisp 20-second roadmap.',
    },
    {
      id: makeId('sl'),
      title: `Introduction to ${titleCase(kws[0] || clean)}`,
      bullets: [
        `Central role in ${subject || 'modern academics'}`,
        'Bridges classroom theory with real applications',
        'Streamlines analysis with repeatable steps',
        'Encourages accuracy and structured clarity',
      ],
      notes: 'Mention one relatable everyday example.',
    },
    {
      id: makeId('sl'),
      title: 'Problem Statement & Goals',
      bullets: [
        'Eliminate inconsistent manual workflows',
        'Define clear inputs, steps, and success criteria',
        'Balance speed, accuracy, and affordability',
        'Deliver clean, verifiable outcomes',
      ],
      notes: 'Clearly state the challenge before explaining the solution.',
    },
    {
      id: makeId('sl'),
      title: 'Working Methodology',
      bullets: [
        '1. Requirement analysis & scope definition',
        '2. Concept design & variable mapping',
        '3. Structured execution & prototyping',
        '4. Testing, verification & refinement',
      ],
      notes: 'Walk through the sequence smoothly from step 1 to 4.',
    },
    {
      id: makeId('sl'),
      title: 'Strengths & Considerations',
      bullets: [
        'Strength: Clear, repeatable, and easy to adopt',
        'Strength: Strong academic clarity with low cost',
        'Consideration: Depends on accurate input data',
        'Consideration: Needs periodic validation',
      ],
      notes: 'Balanced analysis builds credibility with evaluators.',
    },
    {
      id: makeId('sl'),
      title: 'Real-World Applications',
      bullets: [
        'College labs, seminars, and project submissions',
        'Structured team planning & documentation',
        'Independent study and exam revision',
        'Scalable low-cost community initiatives',
      ],
      notes: 'Highlight one concrete example relevant to your class.',
    },
    {
      id: makeId('sl'),
      title: 'Future Scope',
      bullets: [
        'Deeper integration with open datasets',
        'Interactive visual models & simulations',
        'Broader mobile accessibility',
        'Continuous peer-reviewed refinement',
      ],
      notes: 'Good talking point for viva questions.',
    },
    {
      id: makeId('sl'),
      title: 'Key Takeaways',
      bullets: [
        `Structured mastery of ${clean}`,
        'Consistent, verifiable methodology',
        'Ready for practical application',
      ],
      notes: 'Summarize concisely.',
    },
    {
      id: makeId('sl'),
      title: 'Thank You',
      subtitle: 'Questions & Discussion Welcome',
      bullets: [],
      notes: 'Invite questions politely.',
    },
  ];
  const fallback =
    count <= 2 ? [pool[0], pool[pool.length - 1]] : [...pool.slice(0, count - 1), pool[pool.length - 1]];

  if (settings.provider === 'offline-smart' || (settings.provider !== 'ollama' && !settings.apiKey.trim())) {
    const research = await researchTopicOnline(topic, subject, false);
    if (research.usedLiveWeb) {
      return {
        slides: buildResearchedSlides(research, level, subject, slideCount),
        engineUsed: 'Live Web Slide Engine (₹0)',
        notice: `Built from live facts on "${research.articleTitle}".`,
      };
    }
    return { slides: fallback, engineUsed: 'Offline Smart Engine' };
  }

  try {
    const raw = await callRemoteAI(
      `Create ${count} crisp presentation slides on "${topic}" (${subject}, ${level}). No brand names or watermarks. Return JSON: {"slides":[{"title":"...","subtitle":"...","bullets":["max 12 words"],"notes":"..."}]}`,
      'You are an academic presentation designer. Return valid JSON only.',
      settings,
    );
    const parsed = safeParseJson<{ slides?: Partial<SlidePage>[] }>(raw);
    if (!parsed?.slides || parsed.slides.length < 2) throw new Error('Invalid slide JSON');
    return {
      slides: parsed.slides.slice(0, count).map((s, i) => ({
        id: makeId('sl'),
        title: s.title || `Slide ${i + 1}`,
        subtitle: s.subtitle,
        bullets: Array.isArray(s.bullets) ? s.bullets : [],
        notes: s.notes || '',
      })),
      engineUsed: getProviderLabel(settings),
    };
  } catch (err) {
    return {
      slides: fallback,
      engineUsed: 'Offline Smart Engine (Fallback)',
      notice: `Used offline slide engine (${err instanceof Error ? err.message : 'fallback'}).`,
    };
  }
}
