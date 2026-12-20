import type { TaskTypeId } from '../data/educationCatalog';
import type { DiagramKind, SheetPage } from '../types';

export interface TopicAnalysis {
  domain:
    | 'medical'
    | 'law_edu'
    | 'cs'
    | 'physics'
    | 'chemistry'
    | 'biology'
    | 'math'
    | 'commerce'
    | 'humanities'
    | 'general';
  domainLabel: string;
  keyTerms: string[];
  recommendedDiagram: DiagramKind;
  outline: string[];
  summaryNote: string;
}

const DOMAIN_RULES: Array<{
  domain: TopicAnalysis['domain'];
  label: string;
  patterns: RegExp;
  diagram: DiagramKind;
}> = [
  {
    domain: 'medical',
    label: 'Medical / Pharmacy / Nursing',
    patterns: /\b(pharma\w*|drug\w*|bioavailability|antibiotic\w*|tablet\w*|dosage|pharmacokinetic\w*|pharmacodynamic\w*|nursing|patient|clinical|pathology|anatomy|physiology|mbbs|bds|ayush|bpt|therapy|vaccine|diagnosis|syndrome|disease)\b/i,
    diagram: 'cycle',
  },
  {
    domain: 'law_edu',
    label: 'Law / Education',
    patterns: /\b(llb|constitution\w*|contract\w*|criminal|bns|ipc|tort\w*|jurisprudence|dpsp|natural justice|statute|pedagogy|piaget|vygotsky|curriculum|inclusive education|classroom|teaching|lesson plan|b\.ed|d\.el\.ed)\b/i,
    diagram: 'compare',
  },
  {
    domain: 'cs',
    label: 'Computer Science / IT',
    patterns: /\b(dbms|sql|normali\w*|1nf|2nf|3nf|bcnf|os|operating system\w*|algorithm\w*|data struct\w*|python|java|c\+\+|network\w*|osi|cloud|ai|artificial intelligence|machine learn\w*|cyber\w*|software|html|css|react|database\w*|cpu|scheduling|memory|deadlock|tcp|http|compiler|binary search|tree|dsa)\b/i,
    diagram: 'layers',
  },
  {
    domain: 'physics',
    label: 'Physics / Engineering',
    patterns: /\b(ohm\w*|newton\w*|circuit\w*|voltage|current|resist\w*|optics|lens|mirror|reflection|refraction|wave\w*|quantum|thermo\w*|magnetic|gravity|motion|force|energy|solar|semiconductor|diode|transistor|electric\w*|vlsi|fluid mechanics|strength of materials|surveying|structural)\b/i,
    diagram: 'pipeline',
  },
  {
    domain: 'chemistry',
    label: 'Chemistry',
    patterns: /\b(acid\w*|base\w*|ph|molar\w*|organic|inorganic|polymer\w*|bond\w*|periodic|reaction\w*|titration|electrochem\w*|solution\w*|alkane\w*|benzene|catalyst|oxidation|reduction|compound\w*|atom\w*|molecule\w*|spectroscopy|chatelier)\b/i,
    diagram: 'pipeline',
  },
  {
    domain: 'biology',
    label: 'Biology / Life Science',
    patterns: /\b(cell\w*|dna|rna|mitosis|meiosis|photosynthesis|respirat\w*|heart|blood|nervous|digest\w*|plant\w*|animal\w*|ecosystem|enzyme\w*|hormone\w*|bacteria|virus|genetic\w*|mendel\w*|evolution|botany|zoology|microbio\w*|biotech\w*|agronomy)\b/i,
    diagram: 'cycle',
  },
  {
    domain: 'math',
    label: 'Mathematics / Statistics',
    patterns: /\b(matrix|matrices|determinant\w*|calculus|integrat\w*|derivative\w*|differential|probab\w*|bayes|statistic\w*|theorem|pythagor\w*|trigonometr\w*|vector\w*|algebra|equation\w*|polynomial\w*|series|limit\w*|laplace|geometry)\b/i,
    diagram: 'layers',
  },
  {
    domain: 'commerce',
    label: 'Commerce / Economics / Management',
    patterns: /\b(account\w*|balance sheet|ledger|double entry|income tax|gst|audit\w*|market\w*|demand|supply|gdp|inflation|management|hr|finance|financial|bank\w*|insurance|company|budget|depreciation|elasticity|commerce|b\.com|bba|mba)\b/i,
    diagram: 'compare',
  },
  {
    domain: 'humanities',
    label: 'History / Political Science / Humanities',
    patterns: /\b(history|historical|war|revolt|1857|independ\w*|democra\w*|parliament|gandhi|empire|french revolution|industrial revolution|climate|geography|river|monsoon|soil|sociolog\w*|psycholog\w*|poem|novel|essay|literat\w*|philosophy)\b/i,
    diagram: 'cycle',
  },
];

function cleanWords(topic: string): string[] {
  const stop = new Set([
    'a', 'an', 'the', 'of', 'for', 'in', 'on', 'to', 'and', 'or', 'with', 'write',
    'explain', 'note', 'notes', 'about', 'study', 'class', 'semester', 'assignment',
    'project', 'practical', 'what', 'is', 'are', 'how', 'why', 'short', 'long',
  ]);
  return Array.from(
    new Set(
      topic
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2 && !stop.has(w)),
    ),
  ).slice(0, 6);
}

function cap(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function analyzeTopic(
  topic: string,
  subject: string,
  taskType: TaskTypeId,
): TopicAnalysis {
  const haystack = `${topic} ${subject}`;
  const matched =
    (subject && DOMAIN_RULES.find((r) => r.patterns.test(subject))) ||
    (topic && DOMAIN_RULES.find((r) => r.patterns.test(topic))) ||
    DOMAIN_RULES.find((r) => r.patterns.test(haystack));
  const domain = matched?.domain || 'general';
  const domainLabel = matched?.label || (subject || 'General Studies');
  const recommendedDiagram = matched?.diagram || 'pipeline';
  const terms = cleanWords(topic);
  const keyTerms = terms.length > 0 ? terms.map(cap) : ['Core Concept', 'Working', 'Application'];

  const outline =
    taskType === 'practical'
      ? ['Aim & Objective', 'Apparatus / Requirements', 'Theory & Formula', 'Procedure & Observations', 'Calculations / Analysis', 'Result & Precautions']
      : taskType === 'viva'
        ? ['Core Definition Questions', 'Working & Mechanism Q&A', 'Comparisons & Edge Cases', 'Practical Applications', 'Quick Revision Answers']
        : taskType === 'board-answer'
          ? ['Definition & Introduction', 'Key Points / Principles', 'Diagram & Explanation', 'Advantages / Significance', 'Exam Summary Conclusion']
          : taskType === 'project'
            ? ['Introduction & Motivation', 'Problem Statement', 'Objectives & Scope', 'Methodology & Architecture', 'Expected Outcomes', 'Limitations & Future Scope', 'Conclusion & References']
            : ['Introduction', 'Core Concepts & Principles', 'Detailed Working / Mechanism', 'Examples & Applications', 'Strengths & Limitations', 'Conclusion'];

  return {
    domain,
    domainLabel,
    keyTerms,
    recommendedDiagram,
    outline,
    summaryNote: `Detected ${domainLabel} topic with focus on ${keyTerms.slice(0, 3).join(', ')}.`,
  };
}

function domainDetailParagraph(analysis: TopicAnalysis, topic: string): string {
  const t = cap(topic.trim() || 'the topic');
  switch (analysis.domain) {
    case 'medical':
      return `In medical, nursing, and pharmaceutical studies, ${t} links route/structure, biological mechanism, therapeutic effect, and clinical safety. Highlight ADME factors, dosage/concentration considerations, side effects, and standard quality or patient-care protocols clearly.`;
    case 'law_edu':
      return `In law and education studies, ${t} should be structured around core statutory provisions or learning theories, essential elements, landmark cases or classroom applications, exceptions, and a balanced conclusion.`;
    case 'cs':
      return `From a computing perspective, ${t} organizes data, logic, and execution rules so systems remain fast, predictable, and maintainable. Core elements include input validation, structured processing, memory/storage efficiency, and clean error handling.`;
    case 'physics':
      return `Physically, ${t} describes a measurable relationship between governing quantities (with proper SI units). Verify constants, sign conventions, and boundary conditions carefully before drawing the final V-I, ray, or force diagram.`;
    case 'chemistry':
      return `Chemically, ${t} depends on molecular structure, bond behavior, temperature, pressure, and reagent conditions. Always balance equations completely, label states (s, l, g, aq), and note color or precipitate observations clearly.`;
    case 'biology':
      return `Biologically, ${t} maintains homeostasis and survival through coordinated structures and pathways. Linking each labelled part to its exact physiological function makes long answers far clearer and higher scoring.`;
    case 'math':
      return `Mathematically, ${t} requires stating every assumption and theorem clearly before substituting values. Show each algebraic simplification on a separate line and box the final verified expression with appropriate units if applied.`;
    case 'commerce':
      return `In commerce and economics, ${t} balances financial accuracy, statutory rules, and stakeholder value. Support definitions with neat tabular comparisons, journal/ratio logic, and one real business example.`;
    case 'humanities':
      return `Historically and socially, ${t} should be explained chronologically: background context, primary causes, turning points, key personalities or provisions, and long-term impact on society.`;
    default:
      return `Academic understanding of ${t} rests on clear definitions, structured reasoning, supporting examples, and honest evaluation of both benefits and practical constraints.`;
  }
}

export function buildDeepOfflinePages(input: {
  topic: string;
  level: string;
  subject: string;
  taskType: TaskTypeId;
  pageCount: number;
  includeDiagrams: boolean;
  analysis: TopicAnalysis;
}): SheetPage[] {
  const { topic, level, subject, taskType, pageCount, includeDiagrams, analysis } = input;
  const cleanTitle = cap(topic.trim() || 'Academic Assignment');
  const k = analysis.keyTerms;
  const domainNote = domainDetailParagraph(analysis, cleanTitle);

  const practicalExtra =
    taskType === 'practical'
      ? [
          {
            heading: '1. Aim & Apparatus',
            diagram: 'none' as DiagramKind,
            body: `Aim:\nTo study, perform, and verify the observations related to ${cleanTitle} (${level}).\n\nApparatus / Materials Required:\n- Standard laboratory kit / apparatus for ${subject || analysis.domainLabel}\n- Measuring instrument / scale (check zero error first)\n- Observation notebook, pencil, and calculator\n\nTheory:\n${domainNote}`,
          },
          {
            heading: '2. Procedure & Precautions',
            diagram: includeDiagrams ? analysis.recommendedDiagram : ('none' as DiagramKind),
            diagramTitle: `Fig 1.1: Experimental Setup — ${k[0]}`,
            diagramLabels: ['Prepare', 'Calibrate', 'Measure', 'Record'],
            body: `Step-by-Step Procedure:\n1. Clean and inspect every apparatus component before starting.\n2. Record least count and initial zero error carefully.\n3. Take at least 4 to 5 steady readings while avoiding parallax error.\n4. Tabulate observations neatly with correct units.\n5. Compute the mean value and compare with standard theory.\n\nPrecautions:\n- Always keep eye level perpendicular to the scale.\n- Switch off power / close reagents immediately after reading.\n- Double-check calculations before writing the final result.`,
          },
          {
            heading: '3. Observation Table & Result',
            diagram: 'none' as DiagramKind,
            body: `Sample Observation Log:\nS.No | Input / Condition | Observed Reading | Expected | Remarks\n  1  |      Trial 1      |    _________     |  ______  |  Verify\n  2  |      Trial 2      |    _________     |  ______  |  Verify\n  3  |      Trial 3      |    _________     |  ______  |  Verify\n  4  |      Trial 4      |    _________     |  ______  |  Verify\n\nResult:\nThe practical study of ${cleanTitle} was carried out systematically. Experimental trends agree with standard ${subject || analysis.domainLabel} principles within minor permissible error.`,
          },
        ]
      : [];

  const coreSections = [
    {
      heading: `1. Introduction — ${cleanTitle}`,
      diagram: includeDiagrams ? analysis.recommendedDiagram : ('none' as DiagramKind),
      diagramTitle: `Fig 1.1: ${k[0]} Overview`,
      diagramLabels: k.length >= 4 ? k.slice(0, 4) : ['Input', k[0] || 'Process', 'Check', 'Output'],
      body: `${cleanTitle} is a core topic in ${subject || analysis.domainLabel} (${level}). It directly involves key concepts such as ${k.join(', ')}.\n\n${domainNote}\n\nWhy It Matters:\n- Builds strong foundational clarity for exams and practicals.\n- Connects classroom definitions with real-life examples.\n- Helps structure answers neatly to earn full credit.`,
    },
    {
      heading: '2. Core Principles & Definitions',
      diagram: 'none' as DiagramKind,
      body: `To write a complete, accurate answer on ${cleanTitle}, begin by stating each essential principle clearly:\n\n1. ${k[0] || 'Primary Principle'}: Defines the foundational rule governing the behavior of the system.\n2. ${k[1] || 'Supporting Factor'}: Explains how input changes influence final outcomes.\n3. Relationship & Condition: Always state the assumptions under which the rule holds true.\n\nExam Tip: Underline key terms (${k.slice(0, 3).join(', ')}) and keep definitions concise—two crisp lines are better than a confusing paragraph.`,
    },
    {
      heading: '3. Detailed Working & Stepwise Analysis',
      diagram: includeDiagrams ? ('layers' as DiagramKind) : ('none' as DiagramKind),
      diagramTitle: `Fig 1.2: Layered Breakdown of ${k[0]}`,
      diagramLabels: ['Foundation', 'Mechanism', 'Verification', 'Result'],
      body: `Working Sequence for ${cleanTitle}:\n\nStep 1 (Setup): Identify given parameters, constraints, and target outcome.\nStep 2 (Mechanism): Apply the governing concept linking ${k[0] || 'input'} with ${k[1] || 'output'}.\nStep 3 (Intermediate Check): Confirm units, logical consistency, and special cases.\nStep 4 (Inference): Interpret what the outcome tells us in practical terms.\n\n${domainNote}`,
    },
    {
      heading: '4. Real-World Examples & Applications',
      diagram: 'none' as DiagramKind,
      body: `Understanding where ${cleanTitle} appears in real life strengthens retention and makes answers stand out:\n\n- Classroom & Lab Use: Used directly in experiments, worked exercises, and problem sets.\n- Industry & Daily Life: Applied to improve reliability, efficiency, and decision-making.\n- Higher Studies: Serves as a prerequisite for advanced topics across ${subject || analysis.domainLabel}.\n\nAlways include at least one concrete example in long-answer questions.`,
    },
    {
      heading: '5. Advantages & Limitations',
      diagram: includeDiagrams ? ('compare' as DiagramKind) : ('none' as DiagramKind),
      diagramTitle: 'Fig 1.3: Strengths vs Considerations',
      diagramLabels: ['Clear & structured', 'Reliable results', 'Needs valid inputs', 'Context limits'],
      body: `Strengths / Advantages:\n- Offers a clear, logical, and repeatable approach.\n- Simplifies complex observations into understandable parts.\n- Works reliably when assumptions and conditions are respected.\n\nLimitations / Challenges:\n- Accuracy falls if input measurements or assumptions are flawed.\n- Ideal textbook models may require adjustment for real-world noise.\n- Needs careful checking for boundary and exception cases.`,
    },
    {
      heading: '6. Important Viva & Short Questions',
      diagram: 'none' as DiagramKind,
      body: `Q1. State the main purpose of ${cleanTitle}?\nAns: It explains and organizes ${k.slice(0, 3).join(', ')} systematically in ${subject || analysis.domainLabel}.\n\nQ2. What assumption is most important here?\nAns: Keeping standard conditions constant and verifying inputs before applying the rule.\n\nQ3. Mention one common mistake students make.\nAns: Skipping units, missing labels on diagrams, or writing conclusions without proof.`,
    },
    {
      heading: '7. Conclusion & References',
      diagram: 'none' as DiagramKind,
      body: `Conclusion:\nIn summary, ${cleanTitle} is an essential pillar of ${subject || analysis.domainLabel} for ${level} learners. By mastering the core definitions, stepwise working, neat diagram, and real-world applications covered in these pages, students can approach exams, practicals, and projects with complete confidence.\n\nReferences:\n1. Prescribed Textbook — ${subject || analysis.domainLabel} (${level})\n2. Class Notes & Standard Lab Manual\n3. Open Educational Resources (NCERT / NPTEL / OER Commons)`,
    },
  ];

  const pool = taskType === 'practical' ? [...practicalExtra, ...coreSections] : coreSections;
  const count = Math.max(1, Math.min(20, pageCount));
  const pages: SheetPage[] = [];
  for (let i = 0; i < count; i++) {
    const pick =
      i === count - 1 && count > 3 && taskType !== 'practical'
        ? pool[pool.length - 1]
        : pool[i % pool.length];
    pages.push({
      id: `pg-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      pageNumber: i + 1,
      heading: pick.heading.replace(/^\d+\.\s*/, `${i + 1}. `),
      body: pick.body,
      diagram: pick.diagram,
      diagramTitle: pick.diagramTitle,
      diagramLabels: pick.diagramLabels,
    });
  }
  return pages;
}

/**
 * Paste-Your-Own-Notes splitter: converts ANY textbook/note text cleanly into
 * paginated realistic A4 handwritten pages without truncating words.
 */
export function splitCustomTextIntoPages(rawText: string, title: string): SheetPage[] {
  const cleaned = rawText.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  const paragraphs = cleaned.split(/\n+/);
  const pages: SheetPage[] = [];
  let bucket: string[] = [];
  let charCount = 0;
  const MAX_CHARS_PER_PAGE = 950;

  const flush = () => {
    if (bucket.length === 0) return;
    const idx = pages.length + 1;
    pages.push({
      id: `paste-${Date.now()}-${idx}`,
      pageNumber: idx,
      heading: idx === 1 ? title.trim() || 'Handwritten Notes' : `Page ${idx} (Continued)`,
      body: bucket.join('\n\n'),
      diagram: 'none',
    });
    bucket = [];
    charCount = 0;
  };

  for (const p of paragraphs) {
    const t = p.trim();
    if (!t) continue;
    if (charCount + t.length > MAX_CHARS_PER_PAGE && bucket.length > 0) {
      flush();
    }
    bucket.push(t);
    charCount += t.length;
  }
  flush();
  return pages;
}
