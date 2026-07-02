export const heroContent = {
  badge: "AI-Powered Hiring Intelligence",
  titlePart1: "Hire Smarter with AI-Powered",
  titlePart2: "Hiring Intelligence",
  subtitle: "IntelliHire is an AI-powered recruitment intelligence platform that goes beyond keyword matching. It analyzes skills, experience, behavioral signals, career progression, and semantic understanding to identify the most suitable candidates while detecting inconsistencies and fraudulent profiles.",
  ctaPrimary: "Get Started Free",
  ctaSecondary: "Explore Platform",
  highlights: [
    "AI-Powered Semantic Matching",
    "Explainable Candidate Ranking",
    "Secure Candidate Processing"
  ]
};

export const technologiesUsed = [
  { name: "React", role: "Vite SPA Recruiter Frontend" },
  { name: "FastAPI", role: "High-Performance Python API Gateway" },
  { name: "MongoDB", role: "Flexible Resume Metadata & Audit logs" },
  { name: "FAISS", role: "L2 Cosine Similarity Vector Search" },
  { name: "Sentence Transformers", role: "Local CPU-Optimized Embeddings" },
  { name: "Gemini AI", role: "AI Match Explanations & Summaries" }
];

export const featuresContent = [
  {
    title: "AI Semantic Matching",
    description: "Matches candidates using meaning and context rather than simple keyword searching, understanding transferable skills.",
    icon: "Brain"
  },
  {
    title: "Intelligent Ranking Engine",
    description: "Ranks candidates using a weighted hybrid formula (experience, progression, skills, completeness, activity).",
    icon: "Sliders"
  },
  {
    title: "Resume Intelligence",
    description: "Automatically extracts and summarizes rich candidate profile information from parsed resumes.",
    icon: "FileText"
  },
  {
    title: "Explainable AI Match Rationale",
    description: "Every matched candidate profile contains clear, explainable reasoning behind their semantic score using Gemini.",
    icon: "Sparkles"
  },
  {
    title: "Honeypot & Fraud Filter",
    description: "Detects and screens inconsistent, synthetic, or candidate-injected profile descriptions before recruiters see them.",
    icon: "ShieldAlert"
  },
  {
    title: "Recruiter Analytics",
    description: "Dashboard ofstated experience buckets, top skills counts, and pipeline funnel stages.",
    icon: "TrendingUp"
  },
  {
    title: "Custom Interview Generator",
    description: "Generates personalized, gap-targeted interview questions based on candidate qualifications and role requirements.",
    icon: "MessageSquare"
  },
  {
    title: "GDPR-Compliant Safe Export",
    description: "Export candidate lists to CSV containing only authorized, anonymized, and secure identifiers.",
    icon: "Download"
  }
];

export const comparisonData = {
  title: "Why IntelliHire is Different",
  headers: ["Feature/Capability", "Traditional ATS Systems", "IntelliHire AI Platform"],
  rows: [
    { name: "Search Mechanism", traditional: "Simple Keyword Matches", intellihire: "Deep Semantic Vector Search" },
    { name: "Match Explanation", traditional: "None (Blackbox)", intellihire: "Explainable AI Match Rationale" },
    { name: "Fraud & Inconsistencies", traditional: "Vulnerable to Resume Stuffing", intellihire: "Honeypot Anomaly Filtration" },
    { name: "Career Progress Analysis", traditional: "Basic Work Duration Counts", intellihire: "Stability & Company Size Weights" },
    { name: "Dynamic Interviewing", traditional: "Static Standard Templates", intellihire: "Tailored AI-Generated Questions" },
    { name: "Recruiter Analytics Dashboard", traditional: "Static CSV reports", intellihire: "Interactive Recharts Funnels" }
  ]
};

export const howItWorksSteps = [
  {
    step: "01",
    title: "Upload Job Profile",
    description: "Recruiters paste a job description text, set experience limits, and create roles."
  },
  {
    step: "02",
    title: "AI Understands Requirements",
    description: "Platform parses required/preferred skills and computes an embedding vector."
  },
  {
    step: "03",
    title: "Semantic Candidate Matching",
    description: "Vector search checks the candidate pool in milliseconds, filtering out anomalies."
  },
  {
    step: "04",
    title: "Recruiter Reviews Matches",
    description: "Access explainable matches, summaries, custom interview guides, and CSV exports."
  }
];

export const faqList = [
  {
    question: "How does AI matching work?",
    answer: "IntelliHire uses the Sentence-Transformers model to convert resume details and job descriptions into high-dimensional vector embeddings. It then uses FAISS (Facebook AI Similarity Search) to calculate the cosine similarity between the job requirements and the candidate pool offline on the CPU."
  },
  {
    question: "Is candidate data secure?",
    answer: "Yes, data security is central. We use secure JWT tokens, password hashing, and rate limiting. Candidate exports contain only necessary, anonymized identifiers, preventing data leakages."
  },
  {
    question: "Can recruiters customize candidate ranking?",
    answer: "The ranking engine uses a hybrid formula balancing semantic matching (40%), experience suitability (15%), verified skills (20%), career progression (10%), profile completeness (5%), behavioral platform signals (5%), and potential velocity (5%)."
  },
  {
    question: "What makes IntelliHire different from traditional ATS?",
    answer: "Traditional Applicant Tracking Systems (ATS) rely on exact keyword matches, which can be easily gamed by candidates via 'resume keyword stuffing'. IntelliHire understands the meaning of roles and skills, dynamically filters out synthetic profiles, and provides explainable reasoning for every match."
  }
];

export const securitySectionContent = {
  title: "Enterprise-Grade Security & Ethics",
  subtitle: "IntelliHire is built with a focus on ethical decisions, input sanitation, and robust access controls.",
  features: [
    { title: "Secure JWT Authentication", desc: "User access is managed by cryptographically signed JSON Web Tokens." },
    { title: "Secure Password Hashing", desc: "All user credentials are encrypted using bcrypt." },
    { title: "Role-Based Access Controls", desc: "Strict system limits for Admin, Recruiter, and Viewer access states." },
    { title: "Input Validation & Sanitation", desc: "API inputs are validated through Pydantic models to prevent injection vectors." },
    { title: "Rate Limiting Middleware", desc: "Built-in rate limiter blocks brute force attempts and API spam." },
    { title: "Anonymized Candidate Pipeline", desc: "Strict data separation protects candidate records during processing." }
  ]
};
