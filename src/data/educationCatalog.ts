export const SCHOOL_BOARDS = [
  'CBSE',
  'ICSE / ISC',
  'WBBSE / WBCHSE',
  'State Board',
  'NIOS',
] as const;

export interface SchoolClassEntry {
  id: string;
  shortLabel: string;
  label: string;
  group: 'Middle' | 'Secondary' | 'Higher Secondary';
  subjects: string[];
}

export const SCHOOL_CLASSES: SchoolClassEntry[] = [
  {
    id: 'Class 6',
    shortLabel: 'Class 6',
    label: 'Class 6',
    group: 'Middle',
    subjects: ['Science', 'Mathematics', 'History', 'Geography', 'Civics', 'English', 'Hindi / Bengali', 'Computer'],
  },
  {
    id: 'Class 7',
    shortLabel: 'Class 7',
    label: 'Class 7',
    group: 'Middle',
    subjects: ['Science', 'Mathematics', 'History', 'Geography', 'Civics', 'English', 'Hindi / Bengali', 'Computer'],
  },
  {
    id: 'Class 8',
    shortLabel: 'Class 8',
    label: 'Class 8',
    group: 'Middle',
    subjects: ['Science', 'Mathematics', 'History', 'Geography', 'Civics', 'English', 'Hindi / Bengali', 'Computer'],
  },
  {
    id: 'Class 9',
    shortLabel: 'Class 9',
    label: 'Class 9',
    group: 'Secondary',
    subjects: ['Physics', 'Chemistry', 'Biology', 'Mathematics', 'History', 'Geography', 'Economics', 'Political Science', 'English', 'IT / Computer'],
  },
  {
    id: 'Class 10',
    shortLabel: 'Class 10',
    label: 'Class 10 (Board)',
    group: 'Secondary',
    subjects: ['Physics', 'Chemistry', 'Biology', 'Mathematics', 'History', 'Geography', 'Economics', 'Political Science', 'English', 'Computer Applications'],
  },
  {
    id: 'Class 11 Science',
    shortLabel: '11 Sci',
    label: 'Class 11 — Science',
    group: 'Higher Secondary',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Computer Science', 'English', 'Physical Education'],
  },
  {
    id: 'Class 11 Commerce',
    shortLabel: '11 Com',
    label: 'Class 11 — Commerce',
    group: 'Higher Secondary',
    subjects: ['Accountancy', 'Business Studies', 'Economics', 'Mathematics', 'Informatics Practices', 'English'],
  },
  {
    id: 'Class 11 Arts',
    shortLabel: '11 Arts',
    label: 'Class 11 — Arts / Hum.',
    group: 'Higher Secondary',
    subjects: ['History', 'Political Science', 'Geography', 'Economics', 'Sociology', 'Psychology', 'Philosophy', 'English'],
  },
  {
    id: 'Class 12 Science',
    shortLabel: '12 Sci',
    label: 'Class 12 Board — Science',
    group: 'Higher Secondary',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Computer Science', 'English', 'Physical Education'],
  },
  {
    id: 'Class 12 Commerce',
    shortLabel: '12 Com',
    label: 'Class 12 Board — Commerce',
    group: 'Higher Secondary',
    subjects: ['Accountancy', 'Business Studies', 'Economics', 'Applied Math', 'Informatics Practices', 'English'],
  },
  {
    id: 'Class 12 Arts',
    shortLabel: '12 Arts',
    label: 'Class 12 Board — Arts / Hum.',
    group: 'Higher Secondary',
    subjects: ['History', 'Political Science', 'Geography', 'Economics', 'Sociology', 'Psychology', 'Education', 'English'],
  },
];

export type CollegeCategoryId =
  | 'Engineering'
  | 'Diploma & ITI'
  | 'Computer & IT'
  | 'Science'
  | 'Arts & Humanities'
  | 'Commerce & Mgmt'
  | 'Medical & Pharma'
  | 'Law & Education'
  | 'Other Govt.';

export interface CollegeCourseEntry {
  id: string;
  category: CollegeCategoryId;
  shortLabel: string;
  label: string;
  subjects: string[];
}

export const COLLEGE_CATEGORIES: CollegeCategoryId[] = [
  'Engineering',
  'Diploma & ITI',
  'Computer & IT',
  'Science',
  'Arts & Humanities',
  'Commerce & Mgmt',
  'Medical & Pharma',
  'Law & Education',
  'Other Govt.',
];

export const COLLEGE_COURSES: CollegeCourseEntry[] = [
  // Engineering & Tech (IIT / NIT / IIIT / State Govt Engg)
  { id: 'B.Tech CSE', category: 'Engineering', shortLabel: 'B.Tech CSE', label: 'B.Tech / B.E. — CSE, IT & AI/ML', subjects: ['Data Structures & Algorithms', 'DBMS', 'Operating Systems', 'Computer Networks', 'Software Engineering', 'AI & Machine Learning', 'Compiler Design', 'Discrete Math'] },
  { id: 'B.Tech ECE', category: 'Engineering', shortLabel: 'B.Tech ECE', label: 'B.Tech / B.E. — ECE / ETC', subjects: ['Analog Electronics', 'Digital Electronics', 'Signals & Systems', 'Microprocessors', 'Communication Systems', 'VLSI Design', 'Embedded Systems'] },
  { id: 'B.Tech EE', category: 'Engineering', shortLabel: 'B.Tech EE', label: 'B.Tech / B.E. — Electrical (EE)', subjects: ['Circuit Theory', 'Electrical Machines', 'Power Systems', 'Control Systems', 'Power Electronics', 'Electrical Measurements'] },
  { id: 'B.Tech ME', category: 'Engineering', shortLabel: 'B.Tech ME', label: 'B.Tech / B.E. — Mechanical (ME)', subjects: ['Thermodynamics', 'Fluid Mechanics', 'Strength of Materials', 'Manufacturing Technology', 'Machine Design', 'Heat Transfer', 'CAD / CAM'] },
  { id: 'B.Tech CE', category: 'Engineering', shortLabel: 'B.Tech CE', label: 'B.Tech / B.E. — Civil (CE)', subjects: ['Structural Analysis', 'Geotechnical Engineering', 'Surveying', 'Concrete Technology', 'Environmental Engineering', 'Transportation Engineering'] },
  { id: 'B.Tech Chem/Bio', category: 'Engineering', shortLabel: 'Chem / Bio', label: 'B.Tech — Chemical / Biotech', subjects: ['Chemical Process Calc.', 'Mass Transfer', 'Reaction Engineering', 'Bioprocess Engineering', 'Thermodynamics', 'Fluid Operations'] },
  { id: 'M.Tech / M.E.', category: 'Engineering', shortLabel: 'M.Tech / M.E.', label: 'M.Tech / M.E. (Postgraduate)', subjects: ['Research Methodology', 'Advanced Algorithms', 'Optimization Techniques', 'Seminar & Literature Review', 'Thesis / Dissertation'] },

  // Diploma / Polytechnic / ITI
  { id: 'Diploma CSE', category: 'Diploma & ITI', shortLabel: 'Dip. CSE/IT', label: 'Polytechnic Diploma — CSE / IT', subjects: ['C Programming', 'DBMS', 'Operating Systems', 'Web Design', 'Computer Hardware', 'Networking'] },
  { id: 'Diploma ME', category: 'Diploma & ITI', shortLabel: 'Dip. ME', label: 'Polytechnic Diploma — Mechanical', subjects: ['Workshop Technology', 'Engineering Drawing', 'Applied Mechanics', 'Thermal Engineering', 'Machine Elements', 'Metrology'] },
  { id: 'Diploma CE', category: 'Diploma & ITI', shortLabel: 'Dip. CE', label: 'Polytechnic Diploma — Civil', subjects: ['Building Materials', 'Surveying', 'AutoCAD / Drawing', 'RCC Design', 'Hydraulics', 'Estimating & Costing'] },
  { id: 'Diploma EE/ECE', category: 'Diploma & ITI', shortLabel: 'Dip. EE/ECE', label: 'Polytechnic Diploma — EE / ECE', subjects: ['Basic Electrical', 'Electronics Devices', 'Electrical Machines', 'PLC & Automation', 'Power Distribution', 'Microcontrollers'] },
  { id: 'ITI', category: 'Diploma & ITI', shortLabel: 'ITI Trade', label: 'ITI (Electrician / Fitter / COPA)', subjects: ['Trade Theory', 'Trade Practical', 'Workshop Calc. & Science', 'Engineering Drawing', 'Employability Skills'] },

  // Computer & IT
  { id: 'BCA', category: 'Computer & IT', shortLabel: 'BCA', label: 'BCA (Bachelor of Comp. App.)', subjects: ['C / C++ Programming', 'Java', 'Python', 'DBMS', 'Web Technologies', 'Data Structures', 'Operating Systems', 'Computer Architecture'] },
  { id: 'MCA', category: 'Computer & IT', shortLabel: 'MCA', label: 'MCA (Master of Comp. App.)', subjects: ['Advanced Algorithms', 'Cloud Computing', 'Distributed Systems', 'Cyber Security', 'Data Science', 'Software Project Mgmt.'] },
  { id: 'B.Sc CS/IT', category: 'Computer & IT', shortLabel: 'B.Sc CS/IT', label: 'B.Sc Computer Science / IT', subjects: ['Digital Logic', 'Programming in C/Python', 'Data Structures', 'DBMS', 'Computer Networks', 'Linear Algebra'] },
  { id: 'PGDCA', category: 'Computer & IT', shortLabel: 'PGDCA', label: 'PGDCA / DCA', subjects: ['Computer Fundamentals', 'MS Office & Productivity', 'DBMS & SQL', 'Internet & Web Design', 'Programming Basics'] },

  // Science (State & Central Universities)
  { id: 'B.Sc Physics', category: 'Science', shortLabel: 'B.Sc Phy', label: 'B.Sc (Hons/Gen) — Physics', subjects: ['Classical Mechanics', 'Electromagnetism', 'Optics', 'Thermodynamics', 'Quantum Mechanics', 'Solid State Physics', 'Electronics Lab'] },
  { id: 'B.Sc Chemistry', category: 'Science', shortLabel: 'B.Sc Chem', label: 'B.Sc (Hons/Gen) — Chemistry', subjects: ['Inorganic Chemistry', 'Organic Chemistry', 'Physical Chemistry', 'Analytical Chemistry', 'Spectroscopy', 'Lab Practical'] },
  { id: 'B.Sc Math', category: 'Science', shortLabel: 'B.Sc Math', label: 'B.Sc (Hons/Gen) — Mathematics', subjects: ['Calculus', 'Real Analysis', 'Linear Algebra', 'Abstract Algebra', 'Differential Equations', 'Probability & Statistics'] },
  { id: 'B.Sc Bio', category: 'Science', shortLabel: 'B.Sc Bio', label: 'B.Sc — Botany / Zoology', subjects: ['Cell Biology', 'Genetics', 'Plant Physiology', 'Animal Diversity', 'Ecology & Environment', 'Molecular Biology'] },
  { id: 'B.Sc Biotech', category: 'Science', shortLabel: 'Biotech/Micro', label: 'B.Sc Biotechnology / Microbiology', subjects: ['Biochemistry', 'Microbiology', 'Immunology', 'Recombinant DNA Tech.', 'Cell Culture', 'Bioinformatics'] },
  { id: 'B.Sc Agriculture', category: 'Science', shortLabel: 'B.Sc Agri', label: 'B.Sc Agriculture / Forestry', subjects: ['Agronomy', 'Soil Science', 'Horticulture', 'Plant Pathology', 'Agricultural Economics', 'Entomology'] },
  { id: 'M.Sc', category: 'Science', shortLabel: 'M.Sc Core', label: 'M.Sc (Physics / Chem / Math / Bio)', subjects: ['Advanced Core Theory', 'Experimental Methods', 'Computational Modeling', 'Research Seminar', 'Dissertation'] },

  // Arts & Humanities
  { id: 'B.A English', category: 'Arts & Humanities', shortLabel: 'B.A English', label: 'B.A (Hons/Gen) — English', subjects: ['British Literature', 'Indian Writing in English', 'American Literature', 'Literary Theory', 'Grammar & Composition', 'Postcolonial Lit.'] },
  { id: 'B.A History', category: 'Arts & Humanities', shortLabel: 'B.A History', label: 'B.A (Hons/Gen) — History', subjects: ['Ancient India', 'Medieval India', 'Modern Indian History', 'World History', 'European History', 'Historiography'] },
  { id: 'B.A Pol. Sci', category: 'Arts & Humanities', shortLabel: 'B.A Pol.Sci', label: 'B.A — Political Science', subjects: ['Political Theory', 'Indian Constitution', 'Public Administration', 'International Relations', 'Comparative Politics', 'Western Political Thought'] },
  { id: 'B.A Economics', category: 'Arts & Humanities', shortLabel: 'B.A Econ', label: 'B.A / B.Sc — Economics', subjects: ['Microeconomics', 'Macroeconomics', 'Indian Economy', 'Econometrics', 'Public Finance', 'Development Economics'] },
  { id: 'B.A Geo/Soc/Psy', category: 'Arts & Humanities', shortLabel: 'Geo/Soc/Psy', label: 'B.A — Geography / Sociology / Psych.', subjects: ['Physical Geography', 'Human Geography', 'Indian Society', 'Social Research Methods', 'General Psychology', 'Developmental Psychology'] },
  { id: 'B.A Languages', category: 'Arts & Humanities', shortLabel: 'Lang. / JMC', label: 'B.A — Hindi / Bengali / Sanskrit / JMC', subjects: ['Core Literature', 'Linguistics & Grammar', 'Translation Studies', 'Media & Journalism', 'Creative Writing'] },
  { id: 'M.A', category: 'Arts & Humanities', shortLabel: 'M.A', label: 'M.A (Postgraduate Humanities)', subjects: ['Advanced Theory', 'Critical Analysis', 'Research Methodology', 'Contemporary Issues', 'Dissertation'] },

  // Commerce & Management
  { id: 'B.Com', category: 'Commerce & Mgmt', shortLabel: 'B.Com', label: 'B.Com (Hons / General)', subjects: ['Financial Accounting', 'Cost Accounting', 'Corporate Accounting', 'Income Tax & GST', 'Business Law', 'Auditing', 'Business Economics'] },
  { id: 'M.Com', category: 'Commerce & Mgmt', shortLabel: 'M.Com', label: 'M.Com (Master of Commerce)', subjects: ['Advanced Accounting', 'Corporate Tax Planning', 'Financial Markets', 'Business Statistics', 'Strategic Management'] },
  { id: 'BBA', category: 'Commerce & Mgmt', shortLabel: 'BBA', label: 'BBA / BMS', subjects: ['Principles of Management', 'Marketing Management', 'Financial Management', 'HR Management', 'Organizational Behavior', 'Business Ethics'] },
  { id: 'MBA', category: 'Commerce & Mgmt', shortLabel: 'MBA', label: 'MBA (Postgraduate)', subjects: ['Managerial Economics', 'Corporate Finance', 'Strategic Marketing', 'Operations & Supply Chain', 'Business Analytics', 'Case Study Report'] },

  // Medical, Nursing & Pharmacy
  { id: 'MBBS / BDS', category: 'Medical & Pharma', shortLabel: 'MBBS / BDS', label: 'MBBS / BDS', subjects: ['Anatomy', 'Physiology', 'Biochemistry', 'Pathology', 'Pharmacology', 'Microbiology', 'Community Medicine'] },
  { id: 'B.Pharm', category: 'Medical & Pharma', shortLabel: 'B.Pharm', label: 'B.Pharm / D.Pharm', subjects: ['Pharmaceutics', 'Pharmacology', 'Medicinal Chemistry', 'Pharmacognosy', 'Human Anatomy & Phys.', 'Biochemistry'] },
  { id: 'B.Sc Nursing', category: 'Medical & Pharma', shortLabel: 'Nursing/BMLT', label: 'B.Sc Nursing / BMLT / Allied', subjects: ['Nursing Foundations', 'Anatomy & Physiology', 'Medical-Surgical Nursing', 'Microbiology', 'Community Health', 'Clinical Pathology'] },
  { id: 'BAMS/BHMS/BPT', category: 'Medical & Pharma', shortLabel: 'AYUSH / BPT', label: 'BAMS / BHMS / BPT', subjects: ['Anatomy', 'Physiology', 'Pathology', 'Therapeutics', 'Biomechanics', 'Clinical Practice'] },

  // Law & Education
  { id: 'LLB', category: 'Law & Education', shortLabel: 'LLB / BA LLB', label: 'LLB / BA LLB / BBA LLB', subjects: ['Constitutional Law', 'Law of Contracts', 'Criminal Law (BNS/IPC)', 'Law of Torts', 'Family Law', 'Jurisprudence', 'Evidence Law'] },
  { id: 'B.Ed', category: 'Law & Education', shortLabel: 'B.Ed', label: 'B.Ed (Bachelor of Education)', subjects: ['Childhood & Growing Up', 'Contemporary India & Ed.', 'Learning & Teaching', 'Pedagogy of Subject', 'Assessment for Learning', 'Action Research'] },
  { id: 'D.El.Ed', category: 'Law & Education', shortLabel: 'D.El.Ed', label: 'D.El.Ed / B.P.Ed', subjects: ['Child Development', 'Teaching Methodology', 'School Curriculum', 'Lesson Plan Practical', 'Inclusive Education'] },

  // Other Government Degrees
  { id: 'B.Lib.I.Sc', category: 'Other Govt.', shortLabel: 'B.Lib.I.Sc', label: 'B.Lib.I.Sc (Library Science)', subjects: ['Library Foundations', 'Classification Theory', 'Cataloguing', 'Information Sources', 'Digital Library Systems'] },
  { id: 'BHM', category: 'Other Govt.', shortLabel: 'BHM', label: 'BHM (Hotel & Hospitality Mgmt.)', subjects: ['Food Production', 'F&B Service', 'Front Office Operations', 'Housekeeping', 'Hospitality Law', 'Tourism Management'] },
  { id: 'BSW', category: 'Other Govt.', shortLabel: 'BSW / MSW', label: 'BSW / MSW (Social Work)', subjects: ['Social Work Profession', 'Community Organization', 'Social Case Work', 'Rural Development', 'Field Work Report'] },
];

export const SEMESTERS = ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'] as const;

export type TaskTypeId =
  | 'assignment'
  | 'practical'
  | 'board-answer'
  | 'essay'
  | 'project'
  | 'viva';

export const TASK_TYPES: Array<{ id: TaskTypeId; label: string; desc: string }> = [
  { id: 'assignment', label: 'Assignment', desc: 'Structured answer sheets' },
  { id: 'practical', label: 'Practical / Lab', desc: 'Aim, apparatus, table & result' },
  { id: 'board-answer', label: 'Board Answer', desc: 'High-scoring exam format' },
  { id: 'essay', label: 'Essay / Long Note', desc: 'Flowing academic paragraphs' },
  { id: 'project', label: 'Project Report', desc: 'Objective, method & scope' },
  { id: 'viva', label: 'Viva Q&A', desc: 'Crisp oral exam answers' },
];

/**
 * Smart topic suggestions per subject keyword so students can start in 1 tap.
 */
export function getQuickTopicsForSubject(subject: string): string[] {
  const s = subject.toLowerCase();
  if (/physic|electric|circuit|analog/.test(s)) return ["Verification of Ohm's Law", "Newton's Laws of Motion", 'PN Junction Diode Characteristics', 'Laws of Reflection & Refraction'];
  if (/chem/.test(s)) return ['Acid-Base Titration Practical', 'Le Chatelier Principle', 'Covalent vs Ionic Bonding', 'Periodic Trends & Properties'];
  if (/bio|botan|zool|micro|biotech|nurs|anat/.test(s)) return ['Photosynthesis Light Reaction', 'Mitosis vs Meiosis', 'Structure of Human Heart', 'DNA Replication Mechanism'];
  if (/dbms|sql|data struct|os|operating|network|comp|c\+\+|java|python|ai|cloud|cyber|software/.test(s)) return ['DBMS Normalization (1NF–3NF)', 'CPU Scheduling Algorithms', 'OSI 7-Layer Model', 'Binary Search Tree Operations'];
  if (/math|calcul|algebra|stat|probab/.test(s)) return ['Matrices & Determinants', 'Applications of Derivatives', 'Bayes Theorem & Probability', 'First Order Differential Equations'];
  if (/account|financ|tax|audit|b\.com|econom|market|manage|hr/.test(s)) return ['Double Entry Accounting Principles', 'Law of Demand & Elasticity', 'Final Accounts & Balance Sheet', 'GST Framework in India'];
  if (/history|politic|constitut|civics|sociol|psychol|geog/.test(s)) return ['Fundamental Rights (Indian Constitution)', 'Causes of the Revolt of 1857', 'Indian Monsoon Mechanism', 'Industrial Revolution Impact'];
  if (/law|llb|contract|crim|tort/.test(s)) return ['Essential Elements of a Valid Contract', 'Doctrine of Separation of Powers', 'Fundamental Rights vs DPSP', 'Principles of Natural Justice'];
  if (/ed|pedag|teach/.test(s)) return ["Piaget's Cognitive Development Theory", 'Continuous & Comprehensive Evaluation', 'Constructivist Classroom Strategies', 'Inclusive Education Practices'];
  if (/pharm/.test(s)) return ['Drug Absorption & Bioavailability', 'Classification of Antibiotics', 'Tablet Manufacturing & QC Tests', 'Pharmacokinetics Basics'];
  return [`Introduction to ${subject || 'the Topic'}`, `Core Principles of ${subject || 'Study'}`, `Practical Applications of ${subject || 'Subject'}`];
}

/**
 * Curated School Projects (Class 6–12) so school students can launch ready project files in 1 tap.
 */
export function getSchoolProjectsForClass(classId: string): Array<{ title: string; subject: string }> {
  if (/Class 6|Class 7|Class 8/.test(classId)) {
    return [
      { title: 'Water Cycle & Rainwater Harvesting Model', subject: 'Science' },
      { title: 'Solar System Planets Project File', subject: 'Science' },
      { title: 'Types of Triangles & Symmetry Chart', subject: 'Mathematics' },
      { title: 'Indus Valley Civilization Heritage Project', subject: 'History' },
    ];
  }
  if (/Class 9|Class 10/.test(classId)) {
    return [
      { title: 'The Human Heart Structure & Function', subject: 'Biology' },
      { title: 'Ohm’s Law & Simple Electric Circuit', subject: 'Physics' },
      { title: 'Causes & Impact of the Revolt of 1857', subject: 'History' },
      { title: 'Acid Rain & Environmental Conservation', subject: 'Chemistry' },
    ];
  }
  if (/Commerce/.test(classId)) {
    return [
      { title: 'GST Framework & Impact in India', subject: 'Accountancy' },
      { title: 'Principles of Management (Henry Fayol)', subject: 'Business Studies' },
      { title: 'Law of Demand & Market Equilibrium', subject: 'Economics' },
    ];
  }
  if (/Arts/.test(classId)) {
    return [
      { title: 'Fundamental Rights in the Indian Constitution', subject: 'Political Science' },
      { title: 'Indian Monsoon Mechanism & Agriculture', subject: 'Geography' },
      { title: 'Harappan Town Planning & Culture', subject: 'History' },
    ];
  }
  // Class 11 / 12 Science
  return [
    { title: 'Cockroach Anatomy & Morphology', subject: 'Biology' },
    { title: 'PN Junction Diode & Rectifier Circuit', subject: 'Physics' },
    { title: 'Organic Functional Groups & Tests', subject: 'Chemistry' },
    { title: 'DNA Replication & Transcription Model', subject: 'Biology' },
  ];
}
