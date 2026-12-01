import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  categories,
  coupons,
  courses,
  enrollments,
  instructors,
  lessonProgress,
  lessons,
  orderItems,
  orders,
  reviews,
  sections,
} from "@/db/schema";

const jpeg = (id: number) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200`;
const portrait = (id: number, ext: "jpeg" | "png" = "jpeg") =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.${ext}?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940`;

/* ------------------------------------------------------------------ */
/* reference data                                                      */
/* ------------------------------------------------------------------ */

const CATEGORY_SEED = [
  {
    slug: "development",
    name: "Development",
    blurb: "Front-end, back-end and everything that ships to production.",
    iconName: "Code2",
    accent: "#0d6b4f",
  },
  {
    slug: "data-ai",
    name: "Data & AI",
    blurb: "Machine learning, analytics and applied LLM engineering.",
    iconName: "BrainCircuit",
    accent: "#5b3a63",
  },
  {
    slug: "design",
    name: "Design",
    blurb: "Interface craft, design systems and editorial branding.",
    iconName: "PenTool",
    accent: "#b4462f",
  },
  {
    slug: "business",
    name: "Business",
    blurb: "Finance, strategy and the operating side of building companies.",
    iconName: "Briefcase",
    accent: "#1f5f74",
  },
  {
    slug: "marketing",
    name: "Marketing",
    blurb: "Growth loops, lifecycle and positioning that converts.",
    iconName: "Megaphone",
    accent: "#c2761b",
  },
  {
    slug: "photo-film",
    name: "Photo & Film",
    blurb: "Light, composition and the grammar of moving images.",
    iconName: "Camera",
    accent: "#3f5b32",
  },
  {
    slug: "craft-life",
    name: "Craft & Focus",
    blurb: "Habits, audio craft and the skills that compound quietly.",
    iconName: "Compass",
    accent: "#8a5a2b",
  },
];

const INSTRUCTOR_SEED = [
  {
    slug: "mara-okonjo",
    name: "Mara Okonjo",
    headline: "Staff Engineer, formerly Stripe & Figma",
    company: "Inkwell Labs",
    bio: "Mara has spent eleven years building design systems and TypeScript services used by millions of people. She teaches the way she reviews code: patiently, with receipts, and always in service of the person reading it next.",
    avatarUrl: portrait(33369429),
    yearsTeaching: 9,
    website: "https://inkwell.academy",
  },
  {
    slug: "devin-ruiz",
    name: "Devin Ruiz",
    headline: "Principal ML Engineer · ex-DeepMind",
    company: "Northlight AI",
    bio: "Devin ships recommendation and retrieval systems for a living. His courses focus on the unglamorous 80% of machine learning: data contracts, evaluation, and keeping a model honest once it meets real traffic.",
    avatarUrl: portrait(8495301),
    yearsTeaching: 7,
    website: "https://inkwell.academy",
  },
  {
    slug: "ines-lindqvist",
    name: "Ines Lindqvist",
    headline: "Product Designer · Design systems lead",
    company: "Studio Vant",
    bio: "Ines builds interfaces for regulated industries where clarity is a safety feature. She has run design systems at three companies and mentored more than two hundred designers into their first senior role.",
    avatarUrl: portrait(33680700),
    yearsTeaching: 8,
    website: "https://inkwell.academy",
  },
  {
    slug: "tobias-hale",
    name: "Tobias Hale",
    headline: "Photographer & cinematographer",
    company: "Hale Field Works",
    bio: "Tobias has shot on six continents for magazines, museums and one very patient brewery. He teaches light the way a chef teaches salt — by taste, repetition and knowing when to stop.",
    avatarUrl: portrait(9002461),
    yearsTeaching: 12,
    website: "https://inkwell.academy",
  },
  {
    slug: "priya-raman",
    name: "Priya Raman",
    headline: "Growth lead · ex-Notion, Loom",
    company: "Ledgerline",
    bio: "Priya has taken three products from zero to eight-figure ARR without burning a hole in the P&L. Her frameworks are boring on purpose: they are meant to survive contact with a real board meeting.",
    avatarUrl: portrait(7752808),
    yearsTeaching: 6,
    website: "https://inkwell.academy",
  },
  {
    slug: "julian-frost",
    name: "Julian Frost",
    headline: "CFO advisor & financial modeler",
    company: "Frost Advisory",
    bio: "Julian has modeled forty-plus funding rounds and untangled twice as many spreadsheets. He believes a good model is a document you can argue with, and teaches founders to build theirs from a blank sheet.",
    avatarUrl: portrait(8495279),
    yearsTeaching: 10,
    website: "https://inkwell.academy",
  },
  {
    slug: "sofia-marchetti",
    name: "Sofia Marchetti",
    headline: "Mix engineer · two-time Grammy nominee",
    company: "Room 12 Studios",
    bio: "Sofia mixes records in a room she built herself. She teaches audio as a craft of decisions under constraints — and insists that your ears, not your plugins, are the thing worth training.",
    avatarUrl: portrait(37273005, "png"),
    yearsTeaching: 11,
    website: "https://inkwell.academy",
  },
  {
    slug: "owen-blake",
    name: "Owen Blake",
    headline: "Engineering manager & focus researcher",
    company: "Quiet Hours",
    bio: "Owen spent a decade studying why smart teams produce average work. He now teaches attention as an engineering discipline: measurable, schedulable, and worth defending.",
    avatarUrl: portrait(14950779),
    yearsTeaching: 5,
    website: "https://inkwell.academy",
  },
];

type LessonSpec = string; // "!Title|minutes" -> preview, "#Title" quiz, "@Title" exercise, "%Title" reading
type SectionSpec = { title: string; summary: string; lessons: LessonSpec[] };

type CourseSeed = {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  instructor: string;
  priceCents: number;
  listPriceCents: number;
  level: string;
  lastUpdated: string;
  thumbnail: string;
  tags: string[];
  outcomes: string[];
  requirements: string[];
  includes: string[];
  featured?: boolean;
  bestseller?: boolean;
  rating: number; // x10
  curriculum: SectionSpec[];
};

const COURSE_SEED: CourseSeed[] = [
  {
    slug: "typescript-for-production-apps",
    title: "TypeScript for Production Apps",
    subtitle: "Model your domain so the compiler catches the bug, not your users.",
    description:
      "Most TypeScript courses stop at `string | number`. This one starts there. Over fourteen hours you will build the type layer of a real product: branded ids, discriminated unions for state machines, generic repositories, validation at the boundary, and a test suite that fails loudly instead of silently. Every lesson ends with a refactor you can paste into your own codebase on Monday morning.",
    category: "development",
    instructor: "mara-okonjo",
    priceCents: 1200,
    listPriceCents: 2900,
    level: "intermediate",
    lastUpdated: "February 2026",
    thumbnail: jpeg(574070),
    tags: ["TypeScript", "Architecture", "Testing", "Node.js"],
    outcomes: [
      "Design domain models with branded types and discriminated unions",
      "Write generics that stay readable for the next engineer",
      "Validate untrusted input once, at the boundary, with schema libraries",
      "Refactor a legacy JavaScript module to strict TypeScript without a rewrite",
      "Configure tsconfig, ESLint and CI so type errors cannot ship",
      "Debug inference problems in under five minutes",
    ],
    requirements: [
      "Comfortable writing JavaScript (ES2020+) and using npm",
      "A code editor with TypeScript support (VS Code recommended)",
      "No prior type theory or functional programming required",
    ],
    includes: [
      "14.5 hours of video across 62 lessons",
      "9 graded refactoring exercises with reference solutions",
      "Downloadable tsconfig, ESLint and CI templates",
      "Private cohort channel with weekly office hours",
      "Certificate of completion",
    ],
    featured: true,
    bestseller: true,
    rating: 48,
    curriculum: [
      {
        title: "Reading the type system",
        summary: "How TypeScript actually resolves a type, and why that changes how you write one.",
        lessons: [
          "!Welcome: what production-grade types buy you|6",
          "Structural typing vs nominal thinking|14",
          "Inference, widening and the `as` escape hatch|17",
          "Reading error messages like a compiler|11",
          "%Cheat sheet: the 12 utility types you will really use|8",
        ],
      },
      {
        title: "Modeling the domain",
        summary: "Turn business rules into shapes that make illegal states unrepresentable.",
        lessons: [
          "Branded ids: never pass the wrong uuid again|13",
          "Discriminated unions for state machines|19",
          "Exhaustiveness and the `never` trick|12",
          "@Exercise: model an order lifecycle|25",
          "Optional vs nullable vs absent — three different bugs|15",
        ],
      },
      {
        title: "Generics without the headache",
        summary: "Constraints, defaults and inference sites that keep signatures legible.",
        lessons: [
          "Generic functions step by step|16",
          "Constraints and `keyof` in practice|14",
          "Conditional types and mapped types|21",
          "When NOT to write a generic|9",
          "#Quiz: inference drills|10",
        ],
      },
      {
        title: "Boundaries, validation and data access",
        summary: "Where types meet the messy outside world: HTTP, databases, files, humans.",
        lessons: [
          "Schema validation at the edge|18",
          "Typing a repository layer|15",
          "Drizzle ORM: types that follow your schema|20",
          "Error handling with result types|16",
          "@Exercise: harden an API route|28",
        ],
      },
      {
        title: "Migrating, testing and shipping",
        summary: "Incremental adoption, meaningful tests, and a CI gate you can trust.",
        lessons: [
          "Incremental migration playbook|17",
          "Testing types: expect-type and type-level tests|14",
          "tsconfig strictness ladder|12",
          "CI gates, lint rules and code review habits|13",
          "Capstone: refactor a real JavaScript service|32",
        ],
      },
    ],
  },
  {
    slug: "nextjs-app-router-end-to-end",
    title: "Next.js & the App Router, End to End",
    subtitle: "Server components, streaming, caching and deploys — the whole surface area.",
    description:
      "A build-along course where we ship one real product from `create-next-app` to a monitored production deploy. You will learn where the server/client boundary belongs, how the cache layers actually compose, and how to debug the five mistakes nearly every team makes in their first App Router project.",
    category: "development",
    instructor: "mara-okonjo",
    priceCents: 1400,
    listPriceCents: 3400,
    level: "advanced",
    lastUpdated: "January 2026",
    thumbnail: jpeg(5125366),
    tags: ["Next.js", "React", "Server Components", "Postgres"],
    outcomes: [
      "Decide what belongs in a server component versus a client island",
      "Use streaming, Suspense and loading.tsx for interfaces that feel instant",
      "Reason about the four cache layers instead of guessing",
      "Build route handlers, server actions and mutations that stay consistent",
      "Structure a codebase that survives 200 routes and five engineers",
      "Measure and fix Core Web Vitals regressions",
    ],
    requirements: [
      "Solid React knowledge: hooks, composition, effects",
      "Basic SQL and an understanding of HTTP",
      "Node 20+ installed locally",
    ],
    includes: [
      "18 hours of build-along video",
      "A complete production-grade starter repository",
      "Deployment, monitoring and analytics checklists",
      "Architecture review recordings from real projects",
      "Certificate of completion",
    ],
    featured: true,
    rating: 47,
    curriculum: [
      {
        title: "Mental model first",
        summary: "The rendering pipeline, the boundaries, and the questions to ask before writing code.",
        lessons: [
          "!Tour of the finished app|7",
          "Render paths: static, dynamic, streamed|16",
          "Where the server/client boundary belongs|18",
          "Project setup and folder architecture|14",
        ],
      },
      {
        title: "Data, caching and revalidation",
        summary: "Fetching strategies that keep pages fast without serving stale truth.",
        lessons: [
          "The four caches, drawn honestly|21",
          "Postgres access with Drizzle in server components|19",
          "Revalidation, tags and on-demand updates|17",
          "@Exercise: build a cached catalog page|24",
        ],
      },
      {
        title: "Mutations that feel solid",
        summary: "Server actions, optimistic UI, and error states users can act on.",
        lessons: [
          "Server actions vs route handlers|15",
          "Optimistic updates and rollback|20",
          "Forms, validation and pending states|18",
          "#Quiz: mutation correctness|9",
        ],
      },
      {
        title: "Performance & production",
        summary: "Streaming, bundle budgets, observability and the deploy pipeline.",
        lessons: [
          "Streaming and Suspense boundaries|16",
          "Bundle analysis and code splitting|14",
          "Core Web Vitals in the real world|17",
          "Monitoring, logging and alerting|13",
          "Capstone deploy: CI, preview envs, rollback|26",
        ],
      },
    ],
  },
  {
    slug: "react-performance-field-guide",
    title: "The React Performance Field Guide",
    subtitle: "Measure first, memo second. A systematic approach to fast interfaces.",
    description:
      "Re-render debugging without the folklore. We use the profiler, flame charts and a repeatable triage process to find the three or four problems actually making your app slow — then fix them with the smallest change that holds.",
    category: "development",
    instructor: "owen-blake",
    priceCents: 1300,
    listPriceCents: 3200,
    level: "advanced",
    lastUpdated: "December 2025",
    thumbnail: jpeg(4816921),
    tags: ["React", "Performance", "Profiling"],
    outcomes: [
      "Read a React profiler flame chart with confidence",
      "Identify unnecessary renders before reaching for memo",
      "Apply list virtualization, keying and layout strategies correctly",
      "Keep state local where it belongs and lift it only when needed",
      "Set a performance budget and defend it in CI",
    ],
    requirements: ["Two years of React experience", "A mid-range laptop you can profile on"],
    includes: ["9.5 hours of video", "Profiler walkthrough recordings", "Triage checklist PDF", "Certificate"],
    rating: 46,
    curriculum: [
      {
        title: "Measurement",
        summary: "If you cannot see it, you cannot fix it.",
        lessons: [
          "!Why most performance advice fails|8",
          "Setting up profiler and tracing|13",
          "Reading flame charts|16",
          "%The triage checklist|7",
        ],
      },
      {
        title: "Render behavior",
        summary: "What actually triggers a render, and how to stop the cascade.",
        lessons: [
          "Render triggers, mapped|15",
          "Context pitfalls and splitting|17",
          "memo, useMemo, useCallback — when each pays off|19",
          "@Exercise: fix a laggy table|22",
        ],
      },
      {
        title: "Big lists & heavy views",
        summary: "Virtualization, images, and work that belongs off the main thread.",
        lessons: [
          "Virtualization without breaking a11y|18",
          "Images, fonts and layout shift|14",
          "Web workers for heavy computation|16",
          "#Quiz: diagnose the regression|10",
        ],
      },
      {
        title: "Keeping it fast",
        summary: "Budgets, guards and the habits that prevent regression.",
        lessons: [
          "Performance budgets in CI|15",
          "Reviewing PRs for render cost|12",
          "Case study: 3.2s to 480ms|24",
        ],
      },
    ],
  },
  {
    slug: "applied-machine-learning-python",
    title: "Applied Machine Learning with Python",
    subtitle: "From messy CSV to a monitored model in production.",
    description:
      "No hand-waving, no toy datasets you have seen nine times. You will clean real-world data, choose models with a reason, evaluate them honestly, and deploy one behind an API with drift monitoring. Includes a full capstone you can put in a portfolio.",
    category: "data-ai",
    instructor: "devin-ruiz",
    priceCents: 1400,
    listPriceCents: 3400,
    level: "intermediate",
    lastUpdated: "February 2026",
    thumbnail: jpeg(39205101),
    tags: ["Python", "scikit-learn", "MLOps", "Statistics"],
    outcomes: [
      "Build an end-to-end pipeline: ingest, clean, feature, train, evaluate",
      "Choose between models using bias-variance reasoning, not vibes",
      "Design honest evaluation sets and avoid leakage",
      "Deploy a model behind a FastAPI service with versioning",
      "Monitor drift and set retraining triggers",
      "Explain a model's behaviour to a non-technical stakeholder",
    ],
    requirements: ["Intermediate Python", "High-school statistics", "No prior ML experience needed"],
    includes: [
      "22 hours of video and live coding",
      "6 datasets and 4 notebooks you keep forever",
      "Capstone review by a teaching assistant",
      "Deployment templates for Docker and cloud runtimes",
      "Certificate of completion",
    ],
    featured: true,
    bestseller: true,
    rating: 49,
    curriculum: [
      {
        title: "Foundations that matter",
        summary: "Framing problems as learning problems before touching a library.",
        lessons: [
          "!What ML is actually good for|9",
          "Supervised, unsupervised, and the third category|15",
          "Setting up your environment|11",
          "%Math refresher: the four ideas you need|13",
        ],
      },
      {
        title: "Data work",
        summary: "The unglamorous 60% that decides whether your model works.",
        lessons: [
          "Profiling a messy dataset|18",
          "Cleaning, imputation and leakage traps|21",
          "Feature engineering with intent|19",
          "@Exercise: prepare the churn dataset|27",
        ],
      },
      {
        title: "Models & evaluation",
        summary: "Linear baselines, trees, ensembles — and how to compare them fairly.",
        lessons: [
          "Baselines first, always|14",
          "Regularized linear models|17",
          "Gradient boosting in practice|22",
          "Cross-validation and honest metrics|18",
          "#Quiz: pick the right metric|10",
        ],
      },
      {
        title: "Production ML",
        summary: "Serving, monitoring, and retraining without a hero on call.",
        lessons: [
          "Packaging a model behind an API|20",
          "Feature stores and consistency|16",
          "Drift detection and alerting|17",
          "Capstone: end-to-end deployment|34",
        ],
      },
    ],
  },
  {
    slug: "llm-engineering-ship-ai-features",
    title: "LLM Engineering: Ship Real AI Features",
    subtitle: "Retrieval, evals, guardrails and cost control for products people trust.",
    description:
      "The gap between a demo and a dependable AI feature is engineering. This course covers chunking and retrieval that survives real documents, structured outputs, evaluation harnesses, latency and token budgets, and the failure modes that only appear at scale.",
    category: "data-ai",
    instructor: "devin-ruiz",
    priceCents: 1400,
    listPriceCents: 3500,
    level: "intermediate",
    lastUpdated: "February 2026",
    thumbnail: jpeg(1181271),
    tags: ["LLMs", "RAG", "Evals", "Product"],
    outcomes: [
      "Design a retrieval pipeline tuned to your document corpus",
      "Produce reliable structured outputs from a language model",
      "Build an eval set that catches regressions before users do",
      "Control cost, latency and context windows with real numbers",
      "Add guardrails, redaction and abuse resistance",
      "Decide when an AI feature should not ship",
    ],
    requirements: ["Comfortable with Python or TypeScript", "Basic familiarity with APIs"],
    includes: ["12 hours of video", "An eval harness you can reuse", "Cost calculator spreadsheet", "Certificate"],
    featured: true,
    rating: 47,
    curriculum: [
      {
        title: "How these models behave",
        summary: "Tokens, context, temperature and the failure modes that follow from them.",
        lessons: [
          "!The demo-to-product gap|8",
          "Tokens, context windows and cost math|15",
          "Sampling parameters, honestly explained|13",
          "Why models confabulate|12",
        ],
      },
      {
        title: "Retrieval that survives real documents",
        summary: "Chunking, embeddings, hybrid search and reranking.",
        lessons: [
          "Chunking strategies compared|18",
          "Embeddings and vector stores|17",
          "Hybrid search and reranking|19",
          "@Exercise: build a Q&A over 400 PDFs|29",
        ],
      },
      {
        title: "Reliable outputs",
        summary: "Structured generation, tool use, and retries that do not loop forever.",
        lessons: [
          "Structured outputs and schema enforcement|16",
          "Tool calling patterns|18",
          "Handling partial failures|14",
          "#Quiz: pick the pattern|9",
        ],
      },
      {
        title: "Evals & operations",
        summary: "Measuring quality, guarding against abuse, and shipping with confidence.",
        lessons: [
          "Building an eval set|20",
          "LLM-as-judge, and its limits|15",
          "Guardrails, redaction and prompt injection|17",
          "Cost, latency and caching in production|16",
          "Capstone: launch checklist|22",
        ],
      },
    ],
  },
  {
    slug: "sql-data-modeling-for-analysts",
    title: "SQL & Data Modeling for Analysts",
    subtitle: "Ask better questions of your warehouse — and answer them faster.",
    description:
      "Written for analysts, PMs and founders who live in a database but never formally learned one. Window functions, CTE architecture, star schemas, and the query-performance habits that keep dashboards from timing out.",
    category: "data-ai",
    instructor: "priya-raman",
    priceCents: 1000,
    listPriceCents: 2400,
    level: "beginner",
    lastUpdated: "November 2025",
    thumbnail: jpeg(7433836),
    tags: ["SQL", "Analytics", "Warehousing"],
    outcomes: [
      "Write multi-CTE queries that other people can read",
      "Use window functions for cohorts, retention and running totals",
      "Model a warehouse with star schemas and sensible grains",
      "Read a query plan and fix the slow part",
      "Build a metrics layer that stops argument in meetings",
    ],
    requirements: ["No SQL experience required", "A free Postgres or SQLite install"],
    includes: ["11 hours of video", "80 practice queries with solutions", "Warehouse modeling templates", "Certificate"],
    bestseller: true,
    rating: 48,
    curriculum: [
      {
        title: "SQL fundamentals, fast",
        summary: "Selection, joins, aggregation — with the mental model that makes them click.",
        lessons: [
          "!Why SQL outlives every tool|6",
          "The order of execution|14",
          "Joins, drawn properly|17",
          "@Exercise: your first ten queries|25",
        ],
      },
      {
        title: "Analytical SQL",
        summary: "Window functions, CTEs and the patterns analysts use daily.",
        lessons: [
          "Window functions from scratch|19",
          "Cohort and retention queries|18",
          "CTE architecture for readability|15",
          "#Quiz: read the query, name the answer|10",
        ],
      },
      {
        title: "Modeling the warehouse",
        summary: "Grain, dimensions, facts and the naming discipline that saves teams.",
        lessons: [
          "Star schemas explained|16",
          "Choosing a grain|14",
          "Naming and documentation standards|12",
          "@Exercise: model an e-commerce warehouse|28",
        ],
      },
      {
        title: "Performance & metrics",
        summary: "Query plans, indexes, and a metrics layer people agree on.",
        lessons: [
          "Reading a query plan|15",
          "Indexes and partitioning|13",
          "Building a semantic metrics layer|17",
          "Capstone: an executive dashboard query pack|24",
        ],
      },
    ],
  },
  {
    slug: "design-systems-first-principles",
    title: "Design Systems from First Principles",
    subtitle: "Tokens, components and the governance that keeps a system alive.",
    description:
      "A design system is not a component library — it is an agreement. This course covers how to build the agreement: naming, tokens, accessibility contracts, contribution models, versioning, and the political work of getting product teams to actually adopt it.",
    category: "design",
    instructor: "ines-lindqvist",
    priceCents: 1200,
    listPriceCents: 2900,
    level: "intermediate",
    lastUpdated: "January 2026",
    thumbnail: jpeg(8546649),
    tags: ["Design systems", "Tokens", "Accessibility", "Figma"],
    outcomes: [
      "Audit an existing UI and extract a token architecture",
      "Design components with variants, states and a11y contracts",
      "Write documentation engineers and designers both use",
      "Set up contribution, versioning and deprecation policy",
      "Measure adoption and defend the system's roadmap",
    ],
    requirements: ["Working knowledge of Figma", "Some exposure to HTML/CSS"],
    includes: ["13 hours of video", "Token starter file for Figma", "Governance templates", "Certificate"],
    bestseller: true,
    rating: 49,
    curriculum: [
      {
        title: "What a system actually is",
        summary: "Agreements, constraints and the cost of inconsistency.",
        lessons: [
          "!A system is a contract|8",
          "Auditing an existing product|17",
          "Naming: the hardest design decision|15",
        ],
      },
      {
        title: "Tokens & foundations",
        summary: "Color, type, space and motion as data, not decoration.",
        lessons: [
          "Token architecture in three tiers|19",
          "Color systems that survive dark mode|18",
          "Type scales and vertical rhythm|16",
          "@Exercise: extract tokens from a live app|26",
        ],
      },
      {
        title: "Components with contracts",
        summary: "Variants, states, accessibility and the API designers hand engineers.",
        lessons: [
          "Anatomy of a durable component|17",
          "States: hover, focus, loading, empty, error|15",
          "Accessibility as a component contract|20",
          "%Component spec template|9",
        ],
      },
      {
        title: "Governance & adoption",
        summary: "Contribution, versioning, deprecation and the politics of uptake.",
        lessons: [
          "Contribution models compared|14",
          "Versioning and deprecation policy|13",
          "Measuring adoption|16",
          "Capstone: a 90-day rollout plan|22",
        ],
      },
    ],
  },
  {
    slug: "figma-to-production-interface-craft",
    title: "Figma to Production: Interface Craft",
    subtitle: "Spacing, hierarchy, states and the details that make UI feel expensive.",
    description:
      "A hands-on craft course for designers who want their work to survive the handoff. You will rebuild three real interfaces pixel by pixel, learn to see spacing errors instantly, and produce specs engineers thank you for.",
    category: "design",
    instructor: "ines-lindqvist",
    priceCents: 1000,
    listPriceCents: 2400,
    level: "beginner",
    lastUpdated: "December 2025",
    thumbnail: jpeg(30889258),
    tags: ["Figma", "UI design", "Prototyping"],
    outcomes: [
      "Build layouts on a consistent spacing grid",
      "Create type hierarchy that guides the eye",
      "Design every state: empty, loading, error, partial",
      "Prototype interactions that communicate intent",
      "Hand off specs, tokens and redlines cleanly",
    ],
    requirements: ["Free Figma account", "No design background assumed"],
    includes: ["10 hours of video", "3 practice files", "Component starter library", "Certificate"],
    rating: 47,
    curriculum: [
      {
        title: "Seeing like a designer",
        summary: "Alignment, spacing, contrast — trained by repetition.",
        lessons: [
          "!The 30-second UI critique|7",
          "Grids and spacing scales|15",
          "Contrast and legibility|14",
          "@Exercise: fix this broken screen|20",
        ],
      },
      {
        title: "Building interfaces",
        summary: "Auto layout, components and responsive frames.",
        lessons: [
          "Auto layout mastery|18",
          "Components and variants|16",
          "Responsive frames|15",
          "#Quiz: name the pattern|8",
        ],
      },
      {
        title: "States & motion",
        summary: "The screens nobody designs, and the transitions that explain them.",
        lessons: [
          "Empty, loading and error states|17",
          "Prototyping interactions|16",
          "Motion principles for UI|13",
        ],
      },
      {
        title: "Handoff",
        summary: "Documentation, tokens and the developer conversation.",
        lessons: [
          "Writing a spec engineers read|14",
          "Exporting tokens|12",
          "Capstone: redesign a real product page|30",
        ],
      },
    ],
  },
  {
    slug: "brand-identity-editorial-layout",
    title: "Brand Identity & Editorial Layout",
    subtitle: "Type-led identity systems for magazines, studios and product launches.",
    description:
      "Learn the editorial tradition behind great brand work: grids that breathe, typefaces with character, and identity systems flexible enough for a poster and a favicon. Includes four critiques of student work per module.",
    category: "design",
    instructor: "tobias-hale",
    priceCents: 1100,
    listPriceCents: 2700,
    level: "intermediate",
    lastUpdated: "October 2025",
    thumbnail: jpeg(7283181),
    tags: ["Branding", "Typography", "Print"],
    outcomes: [
      "Build a type-led identity with a clear rationale",
      "Compose editorial grids that carry long-form content",
      "Pair typefaces with intent rather than trend",
      "Produce an identity guideline document",
      "Present and defend work to a client",
    ],
    requirements: ["Basic familiarity with any vector design tool"],
    includes: ["12 hours of video", "4 live critique sessions", "Grid and guideline templates", "Certificate"],
    rating: 46,
    curriculum: [
      {
        title: "Editorial roots",
        summary: "Where modern layout came from and why it still works.",
        lessons: [
          "!A short history of the grid|9",
          "Anatomy of a spread|15",
          "Rhythm, margin and white space|16",
        ],
      },
      {
        title: "Type as identity",
        summary: "Choosing, pairing and setting type with a point of view.",
        lessons: [
          "Typeface anatomy and character|17",
          "Pairing without cliché|15",
          "Setting long-form text|18",
          "@Exercise: three covers, one story|26",
        ],
      },
      {
        title: "Systems & guidelines",
        summary: "Turning a look into a repeatable, delegable system.",
        lessons: [
          "Logo systems and marks|14",
          "Color, image and illustration rules|16",
          "Writing the guideline document|15",
        ],
      },
      {
        title: "Client work",
        summary: "Briefs, budgets, and presenting decisions that stick.",
        lessons: [
          "Reading a brief|12",
          "Presenting identity work|14",
          "Capstone: full identity for a studio|32",
        ],
      },
    ],
  },
  {
    slug: "financial-modeling-for-founders",
    title: "Financial Modeling for Founders",
    subtitle: "Build the model, understand the runway, walk into the board meeting ready.",
    description:
      "From a blank spreadsheet to a three-statement model with scenario toggles, cohort revenue and a fundraise narrative. You will build the model alongside the instructor, cell by cell, then stress-test it against three plausible futures.",
    category: "business",
    instructor: "julian-frost",
    priceCents: 1200,
    listPriceCents: 2900,
    level: "intermediate",
    lastUpdated: "January 2026",
    thumbnail: jpeg(39334008),
    tags: ["Finance", "Modeling", "Fundraising", "Excel"],
    outcomes: [
      "Build a driver-based three-statement model",
      "Model SaaS cohort revenue and expansion correctly",
      "Create scenario and sensitivity toggles",
      "Calculate runway, burn multiple and unit economics",
      "Turn a model into a board-ready narrative",
      "Spot the modeling errors investors notice immediately",
    ],
    requirements: ["Basic spreadsheet skills", "A business you want to model (or our sample)"],
    includes: ["15 hours of video", "A complete model template", "Board deck framework", "Certificate"],
    rating: 48,
    curriculum: [
      {
        title: "Modeling principles",
        summary: "Structure, drivers and the discipline of a clean sheet.",
        lessons: [
          "!Why your model is wrong|8",
          "Driver-based architecture|17",
          "Formatting and auditability|13",
        ],
      },
      {
        title: "Revenue & costs",
        summary: "Cohorts, pricing, churn and the cost lines that surprise founders.",
        lessons: [
          "Cohort revenue modeling|21",
          "Churn, expansion and net retention|18",
          "Headcount and cost planning|16",
          "@Exercise: model your revenue engine|28",
        ],
      },
      {
        title: "The three statements",
        summary: "P&L, balance sheet and cash flow, wired together properly.",
        lessons: [
          "Income statement|15",
          "Balance sheet mechanics|17",
          "Cash flow and the working capital trap|19",
          "#Quiz: find the broken link|10",
        ],
      },
      {
        title: "Scenarios & the story",
        summary: "Toggles, sensitivities, and what a board actually wants to hear.",
        lessons: [
          "Scenario and sensitivity design|16",
          "Runway, burn multiple, unit economics|18",
          "Building the board narrative|15",
          "Capstone: stress-test three futures|26",
        ],
      },
    ],
  },
  {
    slug: "negotiation-and-pricing-strategy",
    title: "Negotiation & Pricing Strategy",
    subtitle: "Price on value, negotiate without flinching, stop leaving money behind.",
    description:
      "Two disciplines that compound: how to set prices customers accept and how to hold your number in a conversation. Built from real transcripts — sales calls, procurement standoffs, freelance rate discussions — with role-play exercises you can record and review.",
    category: "business",
    instructor: "priya-raman",
    priceCents: 1000,
    listPriceCents: 2400,
    level: "all",
    lastUpdated: "September 2025",
    thumbnail: jpeg(6779716),
    tags: ["Sales", "Pricing", "Communication"],
    outcomes: [
      "Diagnose whether you have a pricing or a positioning problem",
      "Design tiered offers that move buyers up, not away",
      "Prepare for a negotiation with a written plan",
      "Handle discounts, procurement and 'it's too expensive'",
      "Close without damaging the relationship",
    ],
    requirements: ["None — designed for founders, freelancers and sales leads"],
    includes: ["8 hours of video", "Negotiation planner workbook", "12 call transcripts annotated", "Certificate"],
    rating: 47,
    curriculum: [
      {
        title: "Pricing",
        summary: "Value, willingness to pay and the structure of an offer.",
        lessons: [
          "!Cost-plus is a trap|7",
          "Researching willingness to pay|16",
          "Tiering and anchoring|15",
          "@Exercise: reprice a real offer|22",
        ],
      },
      {
        title: "Preparing to negotiate",
        summary: "Interests, BATNA and the agenda you control.",
        lessons: [
          "Positions vs interests|14",
          "Knowing your walk-away|12",
          "Building the negotiation plan|15",
        ],
      },
      {
        title: "At the table",
        summary: "Tactics, silence, concessions and the hard conversations.",
        lessons: [
          "Concession patterns that hold value|17",
          "Handling procurement pressure|16",
          "Silence, framing and the last word|13",
          "#Quiz: what would you say next|9",
        ],
      },
      {
        title: "After",
        summary: "Papering the deal and learning from it.",
        lessons: [
          "Contract terms that matter|14",
          "Post-negotiation review|11",
          "Capstone: record and critique a role play|25",
        ],
      },
    ],
  },
  {
    slug: "growth-loops-lifecycle-marketing",
    title: "Growth Loops & Lifecycle Marketing",
    subtitle: "Replace the funnel with systems that compound.",
    description:
      "Acquisition channels decay. Loops do not. This course shows how to map your product's compounding mechanisms, instrument them, and build the lifecycle programs — onboarding, activation, retention, win-back — that make paid spend efficient instead of desperate.",
    category: "marketing",
    instructor: "priya-raman",
    priceCents: 1100,
    listPriceCents: 2700,
    level: "intermediate",
    lastUpdated: "February 2026",
    thumbnail: jpeg(15096572),
    tags: ["Growth", "Lifecycle", "Email", "Analytics"],
    outcomes: [
      "Map and instrument a growth loop end to end",
      "Design onboarding that reaches the aha moment faster",
      "Write lifecycle emails that people do not unsubscribe from",
      "Segment users with behavioural data instead of demographics",
      "Build a weekly experimentation cadence",
      "Report growth numbers executives trust",
    ],
    requirements: ["Some marketing or product experience", "Access to basic analytics"],
    includes: ["12 hours of video", "Loop mapping canvas", "30 swipeable lifecycle emails", "Certificate"],
    featured: true,
    rating: 46,
    curriculum: [
      {
        title: "Loops, not funnels",
        summary: "The mechanisms that compound and how to find yours.",
        lessons: [
          "!Why funnels leak|8",
          "Anatomy of a growth loop|16",
          "Mapping your product's loops|18",
          "%Loop canvas walkthrough|9",
        ],
      },
      {
        title: "Activation",
        summary: "Time-to-value, onboarding and the metrics that predict retention.",
        lessons: [
          "Finding the aha moment with data|17",
          "Onboarding flows that respect attention|16",
          "Activation experiments|14",
          "@Exercise: redesign an onboarding flow|24",
        ],
      },
      {
        title: "Lifecycle programs",
        summary: "Email, push and in-product messaging sequenced around behaviour.",
        lessons: [
          "Segmentation with behavioural events|18",
          "Writing lifecycle copy|15",
          "Win-back and churn prevention|16",
          "#Quiz: pick the trigger|9",
        ],
      },
      {
        title: "Cadence & reporting",
        summary: "Experimentation rhythm, guardrail metrics, honest reporting.",
        lessons: [
          "Running a weekly experiment cadence|14",
          "Guardrails and statistical honesty|16",
          "Capstone: a 90-day growth plan|25",
        ],
      },
    ],
  },
  {
    slug: "cinematic-photography-light-composition",
    title: "Cinematic Photography: Light & Composition",
    subtitle: "Shoot frames that look like stills from a film you want to see.",
    description:
      "A field course. We shoot in available light, learn to read a room in ten seconds, and build composition instincts through deliberate repetition. Every module ends with an assignment and a critique — because photographs improve when someone looks at them.",
    category: "photo-film",
    instructor: "tobias-hale",
    priceCents: 1000,
    listPriceCents: 2400,
    level: "beginner",
    lastUpdated: "November 2025",
    thumbnail: jpeg(2831797),
    tags: ["Photography", "Lighting", "Composition"],
    outcomes: [
      "Read and shape available light in any room",
      "Compose with intention using depth, layering and negative space",
      "Control exposure manually without thinking about it",
      "Direct a subject who has never been photographed",
      "Edit a set down to its strongest ten frames",
    ],
    requirements: ["Any camera, including a phone", "Willingness to shoot outside your comfort zone"],
    includes: ["9 hours of field video", "6 assignments with critique", "Editing presets pack", "Certificate"],
    rating: 49,
    curriculum: [
      {
        title: "Light",
        summary: "Direction, quality, color — the only three things that matter.",
        lessons: [
          "!Reading a room in ten seconds|8",
          "Hard vs soft light|15",
          "Window light, street light, bad light|17",
          "@Assignment: one room, five moods|30",
        ],
      },
      {
        title: "Composition",
        summary: "The grammar of a frame, learned by repetition not rules.",
        lessons: [
          "Layering and depth|16",
          "Negative space and tension|14",
          "Breaking the grid on purpose|15",
          "#Quiz: crop this frame|10",
        ],
      },
      {
        title: "Exposure & craft",
        summary: "Manual control that becomes reflex.",
        lessons: [
          "Triangle, then intuition|17",
          "Focus and motion|14",
          "Shooting in difficult conditions|16",
        ],
      },
      {
        title: "People & post",
        summary: "Directing subjects and editing a set with restraint.",
        lessons: [
          "Directing non-models|18",
          "Culling and sequencing|15",
          "Color grading with restraint|17",
          "Capstone: a ten-frame story|28",
        ],
      },
    ],
  },
  {
    slug: "mixing-mastering-any-daw",
    title: "Mixing & Mastering in Any DAW",
    subtitle: "Train your ears, then make decisions that translate everywhere.",
    description:
      "The plugins change; the decisions do not. We mix four songs in four genres, from raw multitracks to a mastered deliverable, focusing on gain staging, balance, spatial decisions and how to check your work on systems you do not own.",
    category: "craft-life",
    instructor: "sofia-marchetti",
    priceCents: 1100,
    listPriceCents: 2700,
    level: "intermediate",
    lastUpdated: "October 2025",
    thumbnail: jpeg(4974916),
    tags: ["Audio", "Mixing", "Mastering"],
    outcomes: [
      "Gain-stage a session so every processor behaves",
      "Build a static balance before touching a plugin",
      "Place elements in a stereo and depth field with intent",
      "Use compression and EQ as musical decisions",
      "Master to loudness targets without destroying dynamics",
      "Check translation on earbuds, cars and phones",
    ],
    requirements: ["Any DAW", "Headphones or monitors", "Basic recording knowledge"],
    includes: ["14 hours of video", "4 raw multitracks", "Mastering checklists", "Certificate"],
    rating: 47,
    curriculum: [
      {
        title: "Ears first",
        summary: "Hearing frequency, dynamics and space with precision.",
        lessons: [
          "!The plugin myth|7",
          "Ear training drills|16",
          "Room treatment on a budget|14",
        ],
      },
      {
        title: "The mix",
        summary: "Balance, tone, dynamics, space — in that order.",
        lessons: [
          "Gain staging|15",
          "Static balance|18",
          "EQ as subtraction|17",
          "Compression that musical|19",
          "@Exercise: mix a four-piece band|35",
        ],
      },
      {
        title: "Space & width",
        summary: "Reverb, delay, panning and the illusion of depth.",
        lessons: [
          "Reverb choices and returns|17",
          "Delay as arrangement glue|14",
          "Width without phase problems|16",
          "#Quiz: identify the processor|9",
        ],
      },
      {
        title: "Mastering & delivery",
        summary: "Loudness, translation and the final check.",
        lessons: [
          "Master chain, step by step|18",
          "Loudness targets explained|14",
          "Translation checks|13",
          "Capstone: deliver a mastered track|26",
        ],
      },
    ],
  },
  {
    slug: "deep-work-systems-for-builders",
    title: "Deep Work Systems for Builders",
    subtitle: "Protect attention the way you protect uptime.",
    description:
      "A short, practical course on structuring knowledge work: planning in units of attention, designing an environment that resists interruption, and building the review habit that turns effort into compounding skill. No hustle culture, no 4am alarms.",
    category: "craft-life",
    instructor: "owen-blake",
    priceCents: 900,
    listPriceCents: 1900,
    level: "all",
    lastUpdated: "August 2025",
    thumbnail: jpeg(48606),
    tags: ["Focus", "Habits", "Craft"],
    outcomes: [
      "Plan a week in attention units instead of hours",
      "Design rituals that start deep work reliably",
      "Tame notifications, meetings and async noise",
      "Run a weekly review that changes next week",
      "Recover focus after an interrupted month",
    ],
    requirements: ["None"],
    includes: ["6 hours of video", "Weekly planner templates", "Meeting audit worksheet", "Certificate"],
    rating: 45,
    curriculum: [
      {
        title: "Attention as a resource",
        summary: "What the research says and what it does not.",
        lessons: [
          "!The cost of a context switch|8",
          "Attention budgets|14",
          "Energy mapping|12",
        ],
      },
      {
        title: "Systems",
        summary: "Planning, rituals and the shape of a deep day.",
        lessons: [
          "Weekly planning in units|16",
          "Startup and shutdown rituals|13",
          "@Exercise: design your deep day|22",
        ],
      },
      {
        title: "Defence",
        summary: "Notifications, meetings and the politics of availability.",
        lessons: [
          "Notification triage|12",
          "Meeting audit and refusal scripts|15",
          "Async norms for teams|14",
        ],
      },
      {
        title: "Compounding",
        summary: "Review, deliberate practice and long-horizon skill.",
        lessons: [
          "The weekly review|15",
          "Deliberate practice for builders|16",
          "Capstone: a 12-week focus plan|20",
        ],
      },
    ],
  },
  {
    slug: "python-from-zero-to-scripting",
    title: "Python from Zero to Scripting",
    subtitle: "Read, write and automate with Python — no computer-science degree required.",
    description: "A weekend-sized course that gets you from “what is a variable” to a script that saves you an hour a week. Every concept is taught through a task you would actually do: renaming files, cleaning an export, pulling numbers out of a report. No toy problems, no data-science detour.",
    category: "development",
    instructor: "mara-okonjo",
    priceCents: 900,
    listPriceCents: 1900,
    level: "beginner",
    lastUpdated: "February 2026",
    thumbnail: jpeg(4078342),
    tags: [
      "Python",
      "Automation",
      "Beginner",
    ],
    outcomes: [
      "Read other people's Python and know what it does",
      "Write scripts with loops, conditions and functions",
      "Work with files, folders and CSV exports",
      "Automate a repetitive weekly task end to end",
    ],
    requirements: [
      "No programming experience needed",
      "A laptop with Python 3 installed (lesson two shows you how)",
    ],
    includes: [
      "7.5 hours of video across 34 lessons",
      "8 exercises with reference solutions",
      "A starter repository of automation scripts",
      "Certificate of completion",
    ],
    rating: 47,
    curriculum: [
      {
        title: "Getting comfortable",
        summary: "Setup, syntax and the reading habit.",
        lessons: [
          "!Why Python first|6",
          "Installing Python and an editor|11",
          "Variables, types and printing|14",
          "%Cheat sheet: syntax you will use daily|8",
        ],
      },
      {
        title: "Control flow",
        summary: "Conditions and loops without the off-by-one.",
        lessons: [
          "Conditions and truthiness|13",
          "Loops that stop when they should|15",
          "@Exercise: FizzBuzz and beyond|20",
          "#Quiz: trace the loop|9",
        ],
      },
      {
        title: "Data you can work with",
        summary: "Lists, dictionaries and the files around them.",
        lessons: [
          "Lists, dicts and sets|17",
          "Files, CSVs and paths|16",
          "@Exercise: clean a messy export|24",
        ],
      },
      {
        title: "Automating the boring part",
        summary: "Turning a notebook into something that runs itself.",
        lessons: [
          "Functions and modules|15",
          "Arguments, scheduling and logging|16",
          "Capstone: a script that saves an hour a week|26",
        ],
      },
    ],
  },
  {
    slug: "css-layout-mastery",
    title: "CSS Layout Mastery: Grid & Flexbox",
    subtitle: "Stop fighting layout — pick the right tool before writing the rule.",
    description: "Most layout bugs come from choosing the wrong model. This course teaches you to decide between flex and grid in one sentence, then build responsive pages without a wall of media queries. Twelve real components rebuilt from scratch, including the ones that break on mobile.",
    category: "development",
    instructor: "ines-lindqvist",
    priceCents: 1100,
    listPriceCents: 2600,
    level: "intermediate",
    lastUpdated: "January 2026",
    thumbnail: jpeg(270404),
    tags: [
      "CSS",
      "Layout",
      "Responsive",
    ],
    outcomes: [
      "Choose between flexbox and grid with a reason",
      "Build responsive layouts with minimal media queries",
      "Fix overflow, sticky and stacking problems on purpose",
      "Ship layouts that survive real content lengths",
    ],
    requirements: [
      "Basic HTML and CSS",
      "A modern browser and devtools",
    ],
    includes: [
      "9 hours of video",
      "12 rebuilt components you keep",
      "A responsive layout checklist",
      "Certificate of completion",
    ],
    rating: 48,
    curriculum: [
      {
        title: "Layout thinking",
        summary: "The two tools, compared honestly.",
        lessons: [
          "!Flexbox vs grid, decided in one sentence|8",
          "Box model and sizing|14",
          "Flow, containment and stacking|13",
        ],
      },
      {
        title: "Flexbox",
        summary: "Axes, alignment and the toolbar patterns.",
        lessons: [
          "Axes, alignment and distribution|16",
          "Navigation bars and toolbars|15",
          "@Exercise: rebuild a toolbar|22",
          "#Quiz: which property does what|9",
        ],
      },
      {
        title: "Grid",
        summary: "Tracks, areas and responsiveness for free.",
        lessons: [
          "Tracks, gaps and named areas|18",
          "Responsive without media queries|16",
          "@Exercise: a magazine layout|25",
        ],
      },
      {
        title: "Real pages",
        summary: "The parts that only break in production.",
        lessons: [
          "Sticky headers and sidebars|14",
          "Overflow, scroll and mobile keyboards|13",
          "Capstone: one fully responsive page|28",
        ],
      },
    ],
  },
  {
    slug: "api-design-and-docs",
    title: "API Design & Documentation",
    subtitle: "Endpoints other teams can use without messaging you first.",
    description: "Design the surface before the implementation. Naming, status codes, pagination, idempotency, versioning and the documentation that makes an API feel trustworthy — taught through one API built up across the course, reviewed commit by commit.",
    category: "development",
    instructor: "mara-okonjo",
    priceCents: 1200,
    listPriceCents: 2800,
    level: "intermediate",
    lastUpdated: "February 2026",
    thumbnail: jpeg(1181278),
    tags: [
      "APIs",
      "REST",
      "Documentation",
    ],
    outcomes: [
      "Design resource-oriented endpoints that age well",
      "Return errors a client can act on",
      "Handle pagination, filtering and rate limits",
      "Write documentation engineers actually read",
      "Plan a version bump without breaking clients",
    ],
    requirements: [
      "Comfortable with HTTP and one backend language",
    ],
    includes: [
      "8.5 hours of video",
      "An OpenAPI template and contract checklist",
      "Reviewed example repository",
      "Certificate of completion",
    ],
    rating: 46,
    curriculum: [
      {
        title: "Designing the surface",
        summary: "Resources, naming and status codes.",
        lessons: [
          "!Resources, not remote procedure calls|7",
          "Naming and URL structure|14",
          "Status codes and error shapes|16",
        ],
      },
      {
        title: "Shapes and versions",
        summary: "Contracts, pagination and change.",
        lessons: [
          "Request and response contracts|15",
          "Pagination and filtering|14",
          "Versioning strategies|13",
          "%Contract template walkthrough|8",
        ],
      },
      {
        title: "Reliability",
        summary: "What happens when clients retry.",
        lessons: [
          "Idempotency and retries|16",
          "Rate limits and quotas|13",
          "@Exercise: design an upload endpoint|24",
        ],
      },
      {
        title: "Documentation",
        summary: "The part that decides adoption.",
        lessons: [
          "Docs people read|15",
          "OpenAPI without the pain|17",
          "Capstone: publish a small API|26",
        ],
      },
    ],
  },
  {
    slug: "statistics-for-data-decisions",
    title: "Statistics for Data Decisions",
    subtitle: "The five ideas behind every honest analysis.",
    description: "No derivations, no memorised formulas — the reasoning you need to look at a number and know how much to trust it. Distributions, sampling, intervals, tests and the difference between correlation and a decision, taught on real experiment data.",
    category: "data-ai",
    instructor: "devin-ruiz",
    priceCents: 1000,
    listPriceCents: 2400,
    level: "beginner",
    lastUpdated: "December 2025",
    thumbnail: jpeg(39204824),
    tags: [
      "Statistics",
      "Analysis",
      "Experiments",
    ],
    outcomes: [
      "Describe data with the right summary statistic",
      "Read a confidence interval without hand-waving",
      "Run and interpret an A/B test",
      "Tell correlation from causation in a meeting",
      "Write an analysis memo a non-analyst trusts",
    ],
    requirements: [
      "Basic spreadsheet or SQL skills",
      "No maths background required",
    ],
    includes: [
      "8 hours of video",
      "4 real datasets",
      "An analysis memo template",
      "Certificate of completion",
    ],
    rating: 48,
    curriculum: [
      {
        title: "Thinking in distributions",
        summary: "Why the average is rarely the story.",
        lessons: [
          "!Why averages lie|8",
          "Spread, skew and outliers|15",
          "Sampling and its traps|14",
        ],
      },
      {
        title: "Uncertainty",
        summary: "Intervals and tests, plainly.",
        lessons: [
          "Confidence intervals, plainly|16",
          "Hypothesis tests and p-values|18",
          "#Quiz: interpret the result|10",
        ],
      },
      {
        title: "Comparisons",
        summary: "Experiments and their failure modes.",
        lessons: [
          "A/B tests done properly|17",
          "Correlation vs causation|15",
          "@Exercise: analyse a real experiment|25",
        ],
      },
      {
        title: "Communicating",
        summary: "Making the number change a decision.",
        lessons: [
          "Charts that do not mislead|14",
          "Writing the analysis memo|13",
          "Capstone: one decision, one page|22",
        ],
      },
    ],
  },
  {
    slug: "dashboards-people-read",
    title: "Dashboards People Actually Read",
    subtitle: "From data dump to the page someone opens every morning.",
    description: "A dashboard is a product with users. This course covers picking the three numbers that matter, designing for scanning, writing the SQL that keeps it fast, and rolling it out so the old spreadsheet finally dies.",
    category: "data-ai",
    instructor: "priya-raman",
    priceCents: 1100,
    listPriceCents: 2600,
    level: "intermediate",
    lastUpdated: "January 2026",
    thumbnail: jpeg(7877217),
    tags: [
      "Analytics",
      "Dashboards",
      "SQL",
    ],
    outcomes: [
      "Pick metrics a team will act on",
      "Design hierarchy for five-second scanning",
      "Write dashboard queries that stay fast",
      "Document definitions so numbers stop being argued about",
      "Retire the old spreadsheet without a revolt",
    ],
    requirements: [
      "Working SQL",
      "Access to a BI tool or a spreadsheet",
    ],
    includes: [
      "8.5 hours of video",
      "Dashboard critique recordings",
      "A metrics documentation template",
      "Certificate of completion",
    ],
    rating: 47,
    curriculum: [
      {
        title: "Before you build",
        summary: "Audience, grain and trust.",
        lessons: [
          "!Who opens this and why|7",
          "Picking the three numbers|14",
          "Grain, freshness and trust|13",
        ],
      },
      {
        title: "Design",
        summary: "Hierarchy, chart choice and restraint.",
        lessons: [
          "Hierarchy and scanning order|16",
          "Chart choice by question|17",
          "@Exercise: redesign a cluttered board|24",
        ],
      },
      {
        title: "Implementation",
        summary: "Queries, performance and filters.",
        lessons: [
          "SQL for dashboard queries|18",
          "Performance and caching|14",
          "Filters that do not lie|13",
        ],
      },
      {
        title: "Rollout",
        summary: "Definitions, docs and deprecation.",
        lessons: [
          "Documentation and definitions|12",
          "Deprecating the old board|11",
          "Capstone: ship one dashboard|24",
        ],
      },
    ],
  },
  {
    slug: "ai-for-everyday-work",
    title: "AI for Everyday Work",
    subtitle: "Use language models as a thinking partner, not an oracle.",
    description: "A practical, non-technical course on putting AI into the work you already do: writing, research, summarising, planning and the checks that stop you publishing something wrong. Includes a personal prompt library you build as you go.",
    category: "data-ai",
    instructor: "devin-ruiz",
    priceCents: 900,
    listPriceCents: 2200,
    level: "all",
    lastUpdated: "February 2026",
    thumbnail: jpeg(48606),
    tags: [
      "AI",
      "Productivity",
      "Prompting",
    ],
    outcomes: [
      "Prompt with structure instead of hope",
      "Use models for writing, research and synthesis",
      "Verify output quickly without losing the speed",
      "Keep private data out of the wrong place",
      "Build a reusable prompt library for your role",
    ],
    requirements: [
      "None — no technical background assumed",
    ],
    includes: [
      "6 hours of video",
      "A prompt library starter file",
      "Team policy checklist",
      "Certificate of completion",
    ],
    rating: 46,
    curriculum: [
      {
        title: "Mental model",
        summary: "What these tools are and are not.",
        lessons: [
          "!What language models are good at|7",
          "Prompting with structure|15",
          "Checking output without losing the benefit|13",
        ],
      },
      {
        title: "Daily workflows",
        summary: "Writing, research and planning.",
        lessons: [
          "Writing, editing and summarising|16",
          "Research and synthesis|15",
          "@Exercise: a week of tasks, assisted|22",
        ],
      },
      {
        title: "Limits and safety",
        summary: "Where it goes wrong and what that costs.",
        lessons: [
          "Hallucinations and confidence|14",
          "Private data and policy|12",
          "#Quiz: spot the risk|9",
        ],
      },
      {
        title: "Making it stick",
        summary: "Libraries, habits and teammates.",
        lessons: [
          "Your personal prompt library|13",
          "Teaching your team|12",
          "Capstone: one workflow, automated|20",
        ],
      },
    ],
  },
  {
    slug: "motion-design-for-interfaces",
    title: "Motion Design for Interfaces",
    subtitle: "Motion that explains the change, not motion that decorates it.",
    description: "Duration, easing, continuity and choreography — plus the implementation details that keep animation at 60fps and the accessibility rules that let people turn it off. Every pattern is built in CSS and then specified for a developer.",
    category: "design",
    instructor: "ines-lindqvist",
    priceCents: 1200,
    listPriceCents: 2800,
    level: "intermediate",
    lastUpdated: "January 2026",
    thumbnail: jpeg(34746939),
    tags: [
      "Motion",
      "CSS",
      "Accessibility",
    ],
    outcomes: [
      "Choose duration and easing with a reason",
      "Design transitions that preserve object permanence",
      "Implement motion in CSS that stays smooth",
      "Specify motion for developers and design systems",
      "Support reduced-motion preferences properly",
    ],
    requirements: [
      "Comfortable with HTML and CSS",
    ],
    includes: [
      "9 hours of video",
      "A motion spec template",
      "Reference easing library",
      "Certificate of completion",
    ],
    rating: 47,
    curriculum: [
      {
        title: "Principles",
        summary: "Why things move at all.",
        lessons: [
          "!Why things move|8",
          "Duration, easing and distance|16",
          "Continuity and object permanence|14",
        ],
      },
      {
        title: "Patterns",
        summary: "The transitions every product needs.",
        lessons: [
          "Transitions between views|17",
          "Feedback and state changes|15",
          "Loading and progress|13",
          "%Motion spec template|8",
        ],
      },
      {
        title: "Implementation",
        summary: "CSS that survives real devices.",
        lessons: [
          "CSS transitions that hold up|16",
          "Keyframes and orchestration|15",
          "@Exercise: animate a card into a page|24",
        ],
      },
      {
        title: "Responsibility",
        summary: "Accessibility and performance.",
        lessons: [
          "Reduced motion and accessibility|14",
          "Performance budgets for animation|12",
          "Capstone: a motion system|24",
        ],
      },
    ],
  },
  {
    slug: "ux-writing-and-microcopy",
    title: "UX Writing & Microcopy",
    subtitle: "Every label is a decision your user has to make.",
    description: "Short-form writing for interfaces: buttons, labels, empty states, errors, pricing and the destructive moments where one careless word costs trust. Includes an audit framework you can run on any product in an afternoon.",
    category: "design",
    instructor: "ines-lindqvist",
    priceCents: 900,
    listPriceCents: 2200,
    level: "beginner",
    lastUpdated: "December 2025",
    thumbnail: jpeg(6593535),
    tags: [
      "UX writing",
      "Microcopy",
      "Content design",
    ],
    outcomes: [
      "Write labels that reduce hesitation",
      "Design error messages people can act on",
      "Keep voice and tone consistent across screens",
      "Handle pricing, paywalls and refunds in words",
      "Run a copy audit and prioritise the fixes",
    ],
    requirements: [
      "None — designed for designers, PMs and developers",
    ],
    includes: [
      "6.5 hours of video",
      "Before/after rewrite library",
      "Voice and tone template",
      "Certificate of completion",
    ],
    rating: 48,
    curriculum: [
      {
        title: "Foundations",
        summary: "Words are interface.",
        lessons: [
          "!Words are interface|7",
          "Voice, tone and clarity|15",
          "Cutting without losing meaning|13",
        ],
      },
      {
        title: "Core screens",
        summary: "The copy everyone sees daily.",
        lessons: [
          "Buttons, labels and hints|16",
          "Empty and first-run states|15",
          "Errors people can act on|16",
        ],
      },
      {
        title: "Hard moments",
        summary: "Money, deletion and mistakes.",
        lessons: [
          "Confirmations and destructive actions|14",
          "Pricing, paywalls and refunds|15",
          "@Exercise: rewrite a failing flow|22",
        ],
      },
      {
        title: "Systematising",
        summary: "Making it repeatable.",
        lessons: [
          "A voice and tone guide|13",
          "Glossary and translation handoff|12",
          "Capstone: audit a real product|24",
        ],
      },
    ],
  },
  {
    slug: "ops-playbook-small-teams",
    title: "The Ops Playbook for Small Teams",
    subtitle: "Process that removes work instead of adding it.",
    description: "For teams of three to thirty who are drowning in meetings, handovers and half-documented decisions. Map where the week goes, fix the two real bottlenecks, and build the minimum cadence that keeps quality up as you grow.",
    category: "business",
    instructor: "julian-frost",
    priceCents: 1100,
    listPriceCents: 2600,
    level: "intermediate",
    lastUpdated: "November 2025",
    thumbnail: jpeg(8123824),
    tags: [
      "Operations",
      "Process",
      "Teams",
    ],
    outcomes: [
      "Map where work actually goes in a week",
      "Identify and fix the two binding bottlenecks",
      "Design a meeting and planning cadence that survives growth",
      "Write documentation that stays true",
      "Hand over work without a twenty-message thread",
    ],
    requirements: [
      "Some responsibility for how a team works",
    ],
    includes: [
      "7.5 hours of video",
      "Ops audit worksheet",
      "Cadence and handover templates",
      "Certificate of completion",
    ],
    rating: 47,
    curriculum: [
      {
        title: "Diagnosing",
        summary: "Find the bottleneck before adding process.",
        lessons: [
          "!Where work actually goes|8",
          "Mapping the week|14",
          "Finding the two bottlenecks|13",
        ],
      },
      {
        title: "Cadence",
        summary: "Meetings, planning and review.",
        lessons: [
          "Meetings worth keeping|15",
          "Planning and review rhythm|14",
          "@Exercise: rebuild your weekly calendar|20",
        ],
      },
      {
        title: "Systems",
        summary: "Docs, handovers and tools.",
        lessons: [
          "Docs that stay true|15",
          "Handovers and onboarding|14",
          "Tools, and when to add one|12",
        ],
      },
      {
        title: "Scaling",
        summary: "Keeping quality as you add people.",
        lessons: [
          "Delegation without dropping quality|15",
          "Metrics for operations|13",
          "Capstone: a 90-day ops plan|24",
        ],
      },
    ],
  },
  {
    slug: "hiring-your-first-ten",
    title: "Hiring Your First Ten People",
    subtitle: "Write the role, run the loop, decide without bias.",
    description: "Hiring is a design problem. Build a role brief that attracts the right people, run a loop that respects everyone's time, use work samples instead of trivia, and calibrate decisions so the tenth hire is as good as the first.",
    category: "business",
    instructor: "priya-raman",
    priceCents: 1200,
    listPriceCents: 2800,
    level: "intermediate",
    lastUpdated: "February 2026",
    thumbnail: jpeg(6779716),
    tags: [
      "Hiring",
      "Leadership",
      "Interviews",
    ],
    outcomes: [
      "Write a role brief that filters for you",
      "Source candidates beyond your own network",
      "Design a practical work sample",
      "Run structured interviews and scorecards",
      "Calibrate debriefs and make the call",
      "Onboard the first thirty days properly",
    ],
    requirements: [
      "You are involved in hiring, or about to be",
    ],
    includes: [
      "8 hours of video",
      "Scorecard and role brief templates",
      "Interview question bank",
      "Certificate of completion",
    ],
    rating: 48,
    curriculum: [
      {
        title: "Before the job post",
        summary: "Role, scope and sourcing.",
        lessons: [
          "!Hiring for the next six months|8",
          "Writing a role brief|15",
          "Sourcing beyond your network|13",
        ],
      },
      {
        title: "The loop",
        summary: "Screening, samples and structure.",
        lessons: [
          "Screening calls that respect time|14",
          "Practical work samples|17",
          "Structured interviews|16",
          "%Scorecard template|8",
        ],
      },
      {
        title: "Deciding",
        summary: "Calibration, references and offers.",
        lessons: [
          "Calibration and debriefs|15",
          "References and offers|13",
          "#Quiz: spot the biased signal|9",
        ],
      },
      {
        title: "After the yes",
        summary: "Onboarding and retention.",
        lessons: [
          "Onboarding the first thirty days|15",
          "Retention signals worth watching|12",
          "Capstone: design your loop|22",
        ],
      },
    ],
  },
  {
    slug: "positioning-and-messaging",
    title: "Positioning & Messaging That Converts",
    subtitle: "Say the specific thing, to the specific person.",
    description: "Why most copy leaks: it describes the product instead of the change. Find your sharpest edge, write in the customer's words, back it with proof, then test the message where it matters — the homepage, the first email and the sales call.",
    category: "marketing",
    instructor: "priya-raman",
    priceCents: 1000,
    listPriceCents: 2500,
    level: "intermediate",
    lastUpdated: "January 2026",
    thumbnail: jpeg(15096572),
    tags: [
      "Positioning",
      "Copywriting",
      "Messaging",
    ],
    outcomes: [
      "Position against a specific alternative",
      "Write value in the customer's vocabulary",
      "Replace adjectives with proof",
      "Adapt one message across page, email and sales",
      "Run a message test and read it honestly",
    ],
    requirements: [
      "A product or service you want to sell",
    ],
    includes: [
      "7.5 hours of video",
      "Positioning canvas",
      "Rewrite swipe file",
      "Certificate of completion",
    ],
    rating: 47,
    curriculum: [
      {
        title: "Positioning",
        summary: "Choosing the sharp edge.",
        lessons: [
          "!Why generic copy leaks|7",
          "Category and competition|15",
          "Choosing the sharp edge|14",
        ],
      },
      {
        title: "Messaging",
        summary: "Words, proof and rhythm.",
        lessons: [
          "Value in the customer's words|16",
          "Proof, not adjectives|15",
          "@Exercise: rewrite a homepage|22",
        ],
      },
      {
        title: "Channels",
        summary: "One message, three surfaces.",
        lessons: [
          "Landing pages|14",
          "Email and lifecycle|13",
          "Sales conversations|13",
        ],
      },
      {
        title: "Testing",
        summary: "Finding out instead of guessing.",
        lessons: [
          "Message-market tests|15",
          "Reading the signals|12",
          "Capstone: one page, three variants|24",
        ],
      },
    ],
  },
  {
    slug: "video-editing-cut-for-emotion",
    title: "Video Editing: Cut for Emotion",
    subtitle: "Rhythm, contrast and the cut nobody notices.",
    description: "Software-neutral editing craft: how to watch footage like an editor, build a scene, cut dialogue, use sound as half the edit, and deliver without a codec panic. Four projects cut from supplied footage with critiques at each stage.",
    category: "photo-film",
    instructor: "tobias-hale",
    priceCents: 1200,
    listPriceCents: 2800,
    level: "intermediate",
    lastUpdated: "November 2025",
    thumbnail: jpeg(374560),
    tags: [
      "Video",
      "Editing",
      "Storytelling",
    ],
    outcomes: [
      "Watch footage and find the story fast",
      "Build a scene with rhythm and contrast",
      "Cut dialogue without losing the performance",
      "Use sound and colour for mood",
      "Deliver exports that look right everywhere",
    ],
    requirements: [
      "Any editing software",
      "Footage supplied, or your own",
    ],
    includes: [
      "10 hours of video",
      "4 project files and footage packs",
      "Delivery preset checklist",
      "Certificate of completion",
    ],
    rating: 49,
    curriculum: [
      {
        title: "Watching like an editor",
        summary: "Story before software.",
        lessons: [
          "!Story before software|8",
          "Rhythm and breath|15",
          "Continuity and its exceptions|14",
        ],
      },
      {
        title: "The assembly",
        summary: "Structure, selects and scenes.",
        lessons: [
          "Selects and structure|17",
          "Cutting dialogue|16",
          "@Exercise: build a two-minute scene|26",
        ],
      },
      {
        title: "Sound & picture",
        summary: "Half the edit is audio.",
        lessons: [
          "Sound as half the edit|15",
          "Colour for mood, not filters|14",
          "Graphics and titles|12",
        ],
      },
      {
        title: "Delivery",
        summary: "Exports, notes and revisions.",
        lessons: [
          "Exports and codecs, plainly|13",
          "Handling notes and revisions|12",
          "Capstone: a finished short|28",
        ],
      },
    ],
  },
];

type ReviewSeed = {
  course: string;
  author: string;
  email: string;
  rating: number;
  title: string;
  body: string;
  daysAgo: number;
  helpful: number;
};

const REVIEW_SEED: ReviewSeed[] = [
  {
    course: "typescript-for-production-apps",
    author: "Hannah Vogel",
    email: "hannah.vogel@example.com",
    rating: 5,
    title: "The branded-ids lesson alone paid for the course",
    body: "I have used TypeScript for four years and still learned something in the first module. The refactor exercises are brutal in the best way — my team adopted the result-type pattern the week after I finished.",
    daysAgo: 6,
    helpful: 42,
  },
  {
    course: "typescript-for-production-apps",
    author: "Marcus Adeyemi",
    email: "marcus.adeyemi@example.com",
    rating: 5,
    title: "Finally, generics explained by someone who writes them daily",
    body: "Chapter three turned generics from something I copy-pasted into something I can design. Mara explains the trade-offs instead of just the syntax.",
    daysAgo: 21,
    helpful: 27,
  },
  {
    course: "typescript-for-production-apps",
    author: "Elena Duarte",
    email: "elena.duarte@example.com",
    rating: 4,
    title: "Excellent, but the migration chapter is short",
    body: "The content is genuinely production-grade. My only note is that the legacy migration section could go deeper on JavaScript files with JSDoc — I wanted more there.",
    daysAgo: 44,
    helpful: 15,
  },
  {
    course: "nextjs-app-router-end-to-end",
    author: "Sam Okafor",
    email: "sam.okafor@example.com",
    rating: 5,
    title: "The cache-layer explanation is worth the price on its own",
    body: "I stopped guessing after lesson two of module two. We cut our time-to-first-byte by 60% by re-thinking revalidation tags the way Mara shows it.",
    daysAgo: 4,
    helpful: 51,
  },
  {
    course: "nextjs-app-router-end-to-end",
    author: "Yuki Tanaka",
    email: "yuki.tanaka@example.com",
    rating: 4,
    title: "Dense and rewarding",
    body: "Not a beginner course. If you know React well it is the clearest explanation of the App Router I have found. The starter repo is well maintained.",
    daysAgo: 33,
    helpful: 19,
  },
  {
    course: "applied-machine-learning-python",
    author: "Rosa Iglesias",
    email: "rosa.iglesias@example.com",
    rating: 5,
    title: "Got me the job",
    body: "I built the capstone into a portfolio piece and talked about it in every interview. Two interviewers specifically asked about the drift monitoring section. Signed an offer last month.",
    daysAgo: 12,
    helpful: 88,
  },
  {
    course: "applied-machine-learning-python",
    author: "Kwame Boateng",
    email: "kwame.boateng@example.com",
    rating: 5,
    title: "Baselines first — a lesson I keep repeating to colleagues",
    body: "Devin refuses to let you reach for the fancy model until the boring one is measured. That discipline changed how our whole team works.",
    daysAgo: 28,
    helpful: 34,
  },
  {
    course: "applied-machine-learning-python",
    author: "Nadia Petrova",
    email: "nadia.petrova@example.com",
    rating: 4,
    title: "Strong, math-light in a good way",
    body: "If you want derivations this is not it. If you want to ship a model that holds up in production, it is exactly it.",
    daysAgo: 57,
    helpful: 11,
  },
  {
    course: "llm-engineering-ship-ai-features",
    author: "Owen Castellanos",
    email: "owen.castellanos@example.com",
    rating: 5,
    title: "The eval module is the best I have seen anywhere",
    body: "We had a demo and no way to know if it was getting better. Two weeks after this course we had 140 golden examples running in CI.",
    daysAgo: 3,
    helpful: 63,
  },
  {
    course: "llm-engineering-ship-ai-features",
    author: "Aisha Rahman",
    email: "aisha.rahman@example.com",
    rating: 5,
    title: "Retrieval finally clicked",
    body: "Chunking strategies compared side by side on the same corpus — nobody else teaches it like this. Our answer accuracy jumped 22 points.",
    daysAgo: 17,
    helpful: 40,
  },
  {
    course: "sql-data-modeling-for-analysts",
    author: "Ben Lindgren",
    email: "ben.lindgren@example.com",
    rating: 5,
    title: "From copy-pasting queries to writing them",
    body: "The order-of-execution lesson fixed six months of confusion in about fourteen minutes. Practice queries are excellent and the solutions actually explain themselves.",
    daysAgo: 9,
    helpful: 47,
  },
  {
    course: "sql-data-modeling-for-analysts",
    author: "Claudia Meyer",
    email: "claudia.meyer@example.com",
    rating: 4,
    title: "Great for analysts, light on advanced tuning",
    body: "Exactly what I needed as a PM who lives in the warehouse. The query plan section left me wanting a part two.",
    daysAgo: 38,
    helpful: 13,
  },
  {
    course: "design-systems-first-principles",
    author: "Tomás Ferreira",
    email: "tomas.ferreira@example.com",
    rating: 5,
    title: "The governance chapters are the real course",
    body: "Anyone can draw components. Ines teaches the agreement that makes them survive three reorgs. We used the contribution model template verbatim.",
    daysAgo: 7,
    helpful: 55,
  },
  {
    course: "design-systems-first-principles",
    author: "Grace Lim",
    email: "grace.lim@example.com",
    rating: 5,
    title: "Adoption metrics convinced our VP",
    body: "I brought the adoption framework into a roadmap review and got budget for a second systems designer. Rare for a course to change an org chart.",
    daysAgo: 25,
    helpful: 31,
  },
  {
    course: "figma-to-production-interface-craft",
    author: "Peter Novak",
    email: "peter.novak@example.com",
    rating: 5,
    title: "I can see spacing errors now",
    body: "Two months in, I notice a misaligned grid instantly. The critique exercises are what did it.",
    daysAgo: 14,
    helpful: 22,
  },
  {
    course: "figma-to-production-interface-craft",
    author: "Mira Shah",
    email: "mira.shah@example.com",
    rating: 4,
    title: "Solid beginner craft course",
    body: "Clear, unhurried, well produced. The states module should be required viewing for every junior designer.",
    daysAgo: 41,
    helpful: 9,
  },
  {
    course: "financial-modeling-for-founders",
    author: "Daniel Okafor-Reyes",
    email: "daniel.okaforreyes@example.com",
    rating: 5,
    title: "Walked into our Series A with this model",
    body: "Julian builds the model with you, cell by cell, and then breaks it on purpose to show you where it fails. Our lead investor called it the cleanest model they had seen that quarter.",
    daysAgo: 5,
    helpful: 74,
  },
  {
    course: "financial-modeling-for-founders",
    author: "Hannah Bercow",
    email: "hannah.bercow@example.com",
    rating: 5,
    title: "The working-capital trap lesson saved us",
    body: "We were growing into a cash crisis and did not know it. That single lesson reframed our hiring plan.",
    daysAgo: 19,
    helpful: 38,
  },
  {
    course: "negotiation-and-pricing-strategy",
    author: "Victor Almeida",
    email: "victor.almeida@example.com",
    rating: 5,
    title: "Raised my freelance rate 40%",
    body: "The concession-pattern module changed how I talk about money. Two clients pushed back, neither walked, both paid the new rate.",
    daysAgo: 11,
    helpful: 29,
  },
  {
    course: "negotiation-and-pricing-strategy",
    author: "Sanne de Vries",
    email: "sanne.devries@example.com",
    rating: 4,
    title: "Practical, transcript-driven",
    body: "Real calls annotated line by line. I would have liked a longer section on enterprise procurement specifically.",
    daysAgo: 46,
    helpful: 8,
  },
  {
    course: "growth-loops-lifecycle-marketing",
    author: "Leo Marchetti",
    email: "leo.marchetti@example.com",
    rating: 5,
    title: "We deleted our funnel deck",
    body: "Priya's loop canvas exposed three places we were paying for traffic that leaked. Referral loop now drives 28% of signups.",
    daysAgo: 8,
    helpful: 36,
  },
  {
    course: "growth-loops-lifecycle-marketing",
    author: "Farah Nazari",
    email: "farah.nazari@example.com",
    rating: 4,
    title: "Strong on lifecycle, lighter on paid",
    body: "The email sequences are excellent and directly usable. Paid channels get less airtime than I expected — which is honestly the point of the course.",
    daysAgo: 30,
    helpful: 12,
  },
  {
    course: "cinematic-photography-light-composition",
    author: "Isla Fenwick",
    email: "isla.fenwick@example.com",
    rating: 5,
    title: "Shot on a phone, still transformed my work",
    body: "Tobias treats light as the subject. Six assignments in, my frames stopped looking flat.",
    daysAgo: 10,
    helpful: 44,
  },
  {
    course: "cinematic-photography-light-composition",
    author: "Rafael Costa",
    email: "rafael.costa@example.com",
    rating: 5,
    title: "The critique sessions are the difference",
    body: "Having someone look at your work and name exactly what is wrong is worth more than any tutorial. Brutal, kind, useful.",
    daysAgo: 26,
    helpful: 21,
  },
  {
    course: "mixing-mastering-any-daw",
    author: "Jonas Weber",
    email: "jonas.weber@example.com",
    rating: 5,
    title: "Gain staging finally makes sense",
    body: "Sofia mixes four real songs with the raw multitracks included. You can A/B your work against hers, which is humbling and extremely effective.",
    daysAgo: 15,
    helpful: 33,
  },
  {
    course: "mixing-mastering-any-daw",
    author: "Talia Brooks",
    email: "talia.brooks@example.com",
    rating: 4,
    title: "Ear training drills are gold",
    body: "Ten minutes a day for a month and I can identify a 300Hz problem by ear. Could have used one more mastering example.",
    daysAgo: 35,
    helpful: 10,
  },
  {
    course: "deep-work-systems-for-builders",
    author: "Anders Holm",
    email: "anders.holm@example.com",
    rating: 5,
    title: "No hustle culture, just systems",
    body: "The weekly review habit is the single change that stuck. My output is up and I am working less, which I did not expect from a productivity course.",
    daysAgo: 13,
    helpful: 26,
  },
  {
    course: "deep-work-systems-for-builders",
    author: "Naomi Ishikawa",
    email: "naomi.ishikawa@example.com",
    rating: 4,
    title: "Short, sharp, honest",
    body: "Six hours that respect your time. The meeting audit worksheet is now standard on my team.",
    daysAgo: 40,
    helpful: 7,
  },
  {
    course: "react-performance-field-guide",
    author: "Diego Salazar",
    email: "diego.salazar@example.com",
    rating: 5,
    title: "Fixed a two-year-old lag in an afternoon",
    body: "The profiler walkthrough showed me exactly what I had been guessing at. Virtualization module is worth the price alone.",
    daysAgo: 18,
    helpful: 30,
  },
  {
    course: "react-performance-field-guide",
    author: "Karin Olsson",
    email: "karin.olsson@example.com",
    rating: 4,
    title: "Advanced and specific",
    body: "Assumes you have already shipped React at some scale. If you have, this is the most useful performance material I have read.",
    daysAgo: 52,
    helpful: 6,
  },
  {
    course: "brand-identity-editorial-layout",
    author: "Amara Nwosu",
    email: "amara.nwosu@example.com",
    rating: 5,
    title: "Typography with a point of view",
    body: "The pairing exercises broke me out of a two-year habit of reaching for the same three typefaces.",
    daysAgo: 22,
    helpful: 18,
  },
  {
    course: "brand-identity-editorial-layout",
    author: "Lukas Brenner",
    email: "lukas.brenner@example.com",
    rating: 4,
    title: "Beautifully produced, print-leaning",
    body: "Excellent craft instruction. Digital-first brand work gets less coverage, but the principles travel.",
    daysAgo: 49,
    helpful: 5,
  },
  {
    course: "python-from-zero-to-scripting",
    author: "Tomas Berger",
    email: "tomas.berger@example.com",
    rating: 5,
    title: "Automated my Monday report",
    body: "I wrote the capstone script during lesson four and it now runs every Monday before I open my laptop. Nothing about this course felt academic.",
    daysAgo: 5,
    helpful: 17,
  },
  {
    course: "css-layout-mastery",
    author: "Hana Yoshida",
    email: "hana.yoshida@example.com",
    rating: 5,
    title: "Grid finally clicked",
    body: "The one-sentence rule for choosing flex or grid is worth the price. I rebuilt our pricing page from the capstone and the mobile bugs disappeared.",
    daysAgo: 9,
    helpful: 23,
  },
  {
    course: "api-design-and-docs",
    author: "Marcus Bell",
    email: "marcus.bell@example.com",
    rating: 4,
    title: "Great on contracts, would like more auth",
    body: "Naming, errors and versioning are taught properly. I wanted a longer section on authentication flows, but the OpenAPI template alone saved my team a week.",
    daysAgo: 16,
    helpful: 11,
  },
  {
    course: "statistics-for-data-decisions",
    author: "Leah Novak",
    email: "leah.novak@example.com",
    rating: 5,
    title: "Stopped arguing about the same chart",
    body: "Our team now settles disagreements in ten minutes because everyone understands what the interval means. The memo template went straight into use.",
    daysAgo: 7,
    helpful: 31,
  },
  {
    course: "dashboards-people-read",
    author: "Ibrahim Sy",
    email: "ibrahim.sy@example.com",
    rating: 5,
    title: "Killed three spreadsheets",
    body: "We shipped the capstone dashboard and retired the finance spreadsheet the same month. The definitions doc is the unsung hero.",
    daysAgo: 12,
    helpful: 19,
  },
  {
    course: "ai-for-everyday-work",
    author: "Claire Dubois",
    email: "claire.dubois@example.com",
    rating: 4,
    title: "Practical, not hype",
    body: "No grand claims about the future of work — just how to draft, check and reuse prompts. The verification lesson changed how I review output.",
    daysAgo: 4,
    helpful: 14,
  },
  {
    course: "motion-design-for-interfaces",
    author: "Nils Andersen",
    email: "nils.andersen@example.com",
    rating: 5,
    title: "Our designer and engineer now share a spec",
    body: "The motion spec template ended a six-month argument about easing. Reduced-motion support was the part I did not know we were missing.",
    daysAgo: 11,
    helpful: 26,
  },
  {
    course: "ux-writing-and-microcopy",
    author: "Ruth Okoye",
    email: "ruth.okoye@example.com",
    rating: 5,
    title: "Rewrote our error messages in a day",
    body: "Support tickets about the payment failure screen dropped by half after the rewrite exercise. The audit framework is brutally efficient.",
    daysAgo: 6,
    helpful: 21,
  },
  {
    course: "ops-playbook-small-teams",
    author: "Peter Lindqvist",
    email: "peter.lindqvist@example.com",
    rating: 5,
    title: "Two bottlenecks, not twenty",
    body: "We had been adding process for a year and getting slower. Naming the two real bottlenecks and fixing those changed the quarter.",
    daysAgo: 14,
    helpful: 18,
  },
  {
    course: "hiring-your-first-ten",
    author: "Amelia Costa",
    email: "amelia.costa@example.com",
    rating: 5,
    title: "The work sample is the whole course",
    body: "We replaced trivia questions with the sample design from module two and our hire quality jumped immediately.",
    daysAgo: 8,
    helpful: 29,
  },
  {
    course: "positioning-and-messaging",
    author: "Daniel Weiss",
    email: "daniel.weiss@example.com",
    rating: 5,
    title: "Homepage rewrite doubled trial starts",
    body: "Not a magic number, but the variant test was clean and the sharper message won by a lot. Priya's proof-over-adjectives rule stuck.",
    daysAgo: 10,
    helpful: 24,
  },
  {
    course: "video-editing-cut-for-emotion",
    author: "Sofia Ruiz",
    email: "sofia.ruiz@example.com",
    rating: 5,
    title: "Sound as half the edit",
    body: "I had been treating audio as cleanup. The dialogue cutting exercise alone improved my last three projects.",
    daysAgo: 13,
    helpful: 33,
  },
];

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function parseLessonSpec(spec: string) {
  let rest = spec;
  let kind = "video";
  let isPreview = false;
  const flag = rest[0];
  if (flag === "!" || flag === "#" || flag === "@" || flag === "%") {
    rest = rest.slice(1);
    if (flag === "!") isPreview = true;
    if (flag === "#") kind = "quiz";
    if (flag === "@") kind = "exercise";
    if (flag === "%") kind = "article";
  }
  const [title, minutesRaw] = rest.split("|");
  return { title: title.trim(), minutes: Number(minutesRaw ?? 12), kind, isPreview };
}

/** deterministic pseudo-random so seeded analytics look identical across runs */
function makeRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const BUYER_NAMES = [
  "Alice Moreau", "Jonas Weber", "Priya Nair", "Sam Whitfield", "Camila Rojas",
  "Tobias Lund", "Nina Kowalski", "Ravi Chandran", "Emma Lindholm", "Diego Fuentes",
  "Hannah Vogel", "Yusuf Demir", "Grace Lim", "Mateo Bianchi", "Sofia Alvarez",
  "Peter Novak", "Aisha Rahman", "Lucas Meyer", "Mei Zhang", "Owen Castellanos",
  "Fatima Zahra", "Ben Lindgren", "Chloe Dubois", "Kenji Mori", "Zara Hussain",
];

const COUPON_SEED = [
  { code: "INKWELL10", percentOff: 10, label: "10% off your whole cart", active: true },
  { code: "STUDY25", percentOff: 25, label: "25% off — seasonal cohort sale", active: true },
  { code: "TEAM40", percentOff: 40, label: "40% off team licences", active: true },
  { code: "EXPIRED50", percentOff: 50, label: "Retired launch code", active: false },
];

/* ------------------------------------------------------------------ */
/* seed                                                                */
/* ------------------------------------------------------------------ */

export async function seedDatabase() {
  const [existing] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(courses)
    .limit(1);
  if ((existing?.count ?? 0) > 0) return { seeded: false, courses: existing?.count ?? 0 };

  const categoryRows = await db.insert(categories).values(CATEGORY_SEED).returning();
  const categoryBySlug = new Map(categoryRows.map((row) => [row.slug, row]));

  const instructorRows = await db.insert(instructors).values(INSTRUCTOR_SEED).returning();
  const instructorBySlug = new Map(instructorRows.map((row) => [row.slug, row]));

  await db.insert(coupons).values(COUPON_SEED);

  const random = makeRandom(20260214);

  for (const course of COURSE_SEED) {
    const category = categoryBySlug.get(course.category);
    const instructor = instructorBySlug.get(course.instructor);
    if (!category || !instructor) continue;

    const [courseRow] = await db
      .insert(courses)
      .values({
        slug: course.slug,
        title: course.title,
        subtitle: course.subtitle,
        description: course.description,
        categoryId: category.id,
        instructorId: instructor.id,
        priceCents: course.priceCents,
        listPriceCents: course.listPriceCents,
        level: course.level,
        lastUpdated: course.lastUpdated,
        thumbnailUrl: course.thumbnail,
        tags: course.tags,
        outcomes: course.outcomes,
        requirements: course.requirements,
        includes: course.includes,
        featured: Boolean(course.featured),
        bestseller: Boolean(course.bestseller),
        ratingAvg: course.rating,
        ratingCount: 0,
        published: true,
        createdAt: new Date(Date.now() - Math.floor(random() * 400 + 60) * 86_400_000),
      })
      .returning();

    let lessonPosition = 0;
    for (let s = 0; s < course.curriculum.length; s += 1) {
      const section = course.curriculum[s];
      const [sectionRow] = await db
        .insert(sections)
        .values({
          courseId: courseRow.id,
          title: section.title,
          summary: section.summary,
          position: s,
        })
        .returning();

      for (let l = 0; l < section.lessons.length; l += 1) {
        const parsed = parseLessonSpec(section.lessons[l]);
        lessonPosition += 1;
        await db.insert(lessons).values({
          courseId: courseRow.id,
          sectionId: sectionRow.id,
          title: parsed.title,
          kind: parsed.kind,
          minutes: parsed.minutes,
          position: lessonPosition,
          isPreview: parsed.isPreview || l === 0 && s === 0,
          notes:
            parsed.kind === "quiz"
              ? "Ten questions. Unlimited attempts — the explanations are the point."
              : "Workbook, source files and a short reflection prompt included with this lesson.",
        });
      }
    }
  }

  /* reviews + derived rating counts */
  const courseRows = await db.select().from(courses);
  const courseBySlug = new Map(courseRows.map((row) => [row.slug, row]));

  for (const review of REVIEW_SEED) {
    const course = courseBySlug.get(review.course);
    if (!course) continue;
    await db.insert(reviews).values({
      courseId: course.id,
      email: review.email,
      authorName: review.author,
      rating: review.rating,
      title: review.title,
      body: review.body,
      helpful: review.helpful,
      createdAt: new Date(Date.now() - review.daysAgo * 86_400_000),
    });
  }

  for (const course of courseRows) {
    const [agg] = await db
      .select({
        avg: sql<number>`coalesce(round(avg(rating) * 10), 0)::int`,
        count: sql<number>`count(*)::int`,
      })
      .from(reviews)
      .where(sql`${reviews.courseId} = ${course.id}`);
    await db
      .update(courses)
      .set({ ratingAvg: agg?.avg ?? course.ratingAvg, ratingCount: agg?.count ?? 0 })
      .where(sql`${courses.id} = ${course.id}`);
  }

  /* historical orders + enrollments for analytics */
  const learnerEmail = "learner@inkwell.dev";
  const learnerName = "Ada Whitfield";

  for (let i = 0; i < 78; i += 1) {
    const name = BUYER_NAMES[Math.floor(random() * BUYER_NAMES.length)];
    const email = `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`;
    const daysAgo = Math.floor(random() * 120);
    const createdAt = new Date(Date.now() - daysAgo * 86_400_000 - Math.floor(random() * 80_000_000));
    const itemCount = random() > 0.72 ? 2 : 1;
    const picked: typeof courseRows = [];
    while (picked.length < itemCount) {
      const candidate = courseRows[Math.floor(random() * courseRows.length)];
      if (candidate && !picked.some((p) => p.id === candidate.id)) picked.push(candidate);
    }
    const subtotal = picked.reduce((sum, c) => sum + c.priceCents, 0);
    const usedCoupon = random() > 0.78;
    const percentOff = usedCoupon ? [10, 25, 40][Math.floor(random() * 3)] : 0;
    const discount = Math.round((subtotal * percentOff) / 100);
    const code = `INK-${String(1000 + i).slice(0, 4)}-${String(4200 + i * 7).slice(0, 4)}`;

    const [order] = await db
      .insert(orders)
      .values({
        code,
        customerName: name,
        customerEmail: email,
        subtotalCents: subtotal,
        discountCents: discount,
        totalCents: subtotal - discount,
        couponCode: usedCoupon ? (percentOff === 40 ? "TEAM40" : percentOff === 25 ? "STUDY25" : "INKWELL10") : null,
        status: random() > 0.96 ? "refunded" : "paid",
        createdAt,
      })
      .returning();

    for (const course of picked) {
      await db.insert(orderItems).values({
        orderId: order.id,
        courseId: course.id,
        titleSnapshot: course.title,
        priceCents: course.priceCents,
      });
      const [enrollment] = await db
        .insert(enrollments)
        .values({ orderId: order.id, courseId: course.id, email, name, createdAt })
        .onConflictDoNothing()
        .returning();
      if (enrollment && random() > 0.55) {
        const courseLessons = await db
          .select({ id: lessons.id })
          .from(lessons)
          .where(sql`${lessons.courseId} = ${course.id}`);
        const done = Math.floor(courseLessons.length * random() * 0.8);
        for (let d = 0; d < done; d += 1) {
          const lesson = courseLessons[d];
          if (!lesson) continue;
          await db
            .insert(lessonProgress)
            .values({
              enrollmentId: enrollment.id,
              lessonId: lesson.id,
              completedAt: new Date(createdAt.getTime() + (d + 1) * 3_600_000),
            })
            .onConflictDoNothing();
        }
      }
    }
  }

  /* demo learner with visible progress */
  const demoPicks = [
    { slug: "typescript-for-production-apps", progress: 0.62 },
    { slug: "design-systems-first-principles", progress: 0.28 },
    { slug: "deep-work-systems-for-builders", progress: 0 },
  ];
  const demoOrder = await db
    .insert(orders)
    .values({
      code: "INK-DEMO-0001",
      customerName: learnerName,
      customerEmail: learnerEmail,
      subtotalCents: 1200 + 1200 + 900,
      discountCents: 330,
      totalCents: 1200 + 1200 + 900 - 330,
      couponCode: "INKWELL10",
      status: "paid",
      createdAt: new Date(Date.now() - 34 * 86_400_000),
    })
    .returning();

  for (const pick of demoPicks) {
    const course = courseBySlug.get(pick.slug);
    if (!course) continue;
    await db.insert(orderItems).values({
      orderId: demoOrder[0].id,
      courseId: course.id,
      titleSnapshot: course.title,
      priceCents: course.priceCents,
    });
    const [enrollment] = await db
      .insert(enrollments)
      .values({
        orderId: demoOrder[0].id,
        courseId: course.id,
        email: learnerEmail,
        name: learnerName,
        createdAt: new Date(Date.now() - 34 * 86_400_000),
      })
      .onConflictDoNothing()
      .returning();
    if (!enrollment) continue;
    const courseLessons = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(sql`${lessons.courseId} = ${course.id}`)
      .orderBy(lessons.position);
    const done = Math.round(courseLessons.length * pick.progress);
    for (let d = 0; d < done; d += 1) {
      const lesson = courseLessons[d];
      if (!lesson) continue;
      await db.insert(lessonProgress).values({
        enrollmentId: enrollment.id,
        lessonId: lesson.id,
        completedAt: new Date(Date.now() - (done - d) * 4 * 3_600_000),
      });
    }
  }

  return { seeded: true, courses: courseRows.length };
}

/**
 * Keeps an existing database in step with the catalogue source without touching
 * commerce history: applies the current prices to known courses and inserts any
 * new ones (curriculum + reviews included). Orders, enrolments and lesson
 * progress are left exactly as they are.
 */
export async function syncCatalog() {
  const existingRows = await db
    .select({
      id: courses.id,
      slug: courses.slug,
      priceCents: courses.priceCents,
      listPriceCents: courses.listPriceCents,
    })
    .from(courses);
  const existing = new Map(existingRows.map((row) => [row.slug, row]));

  const categoryRows = await db.select().from(categories);
  const instructorRows = await db.select().from(instructors);
  const categoryBySlug = new Map(categoryRows.map((row) => [row.slug, row]));
  const instructorBySlug = new Map(instructorRows.map((row) => [row.slug, row]));

  let repriced = 0;
  let inserted = 0;

  for (const seedCourse of COURSE_SEED) {
    const row = existing.get(seedCourse.slug);

    if (row) {
      if (row.priceCents !== seedCourse.priceCents || row.listPriceCents !== seedCourse.listPriceCents) {
        await db
          .update(courses)
          .set({ priceCents: seedCourse.priceCents, listPriceCents: seedCourse.listPriceCents })
          .where(eq(courses.id, row.id));
        repriced += 1;
      }
      continue;
    }

    const category = categoryBySlug.get(seedCourse.category);
    const instructor = instructorBySlug.get(seedCourse.instructor);
    if (!category || !instructor) continue;

    const [courseRow] = await db
      .insert(courses)
      .values({
        slug: seedCourse.slug,
        title: seedCourse.title,
        subtitle: seedCourse.subtitle,
        description: seedCourse.description,
        categoryId: category.id,
        instructorId: instructor.id,
        priceCents: seedCourse.priceCents,
        listPriceCents: seedCourse.listPriceCents,
        level: seedCourse.level,
        lastUpdated: seedCourse.lastUpdated,
        thumbnailUrl: seedCourse.thumbnail,
        tags: seedCourse.tags,
        outcomes: seedCourse.outcomes,
        requirements: seedCourse.requirements,
        includes: seedCourse.includes,
        featured: Boolean(seedCourse.featured),
        bestseller: Boolean(seedCourse.bestseller),
        ratingAvg: seedCourse.rating,
        ratingCount: 0,
        published: true,
      })
      .returning();

    let position = 0;
    for (let s2 = 0; s2 < seedCourse.curriculum.length; s2 += 1) {
      const section = seedCourse.curriculum[s2];
      const [sectionRow] = await db
        .insert(sections)
        .values({ courseId: courseRow.id, title: section.title, summary: section.summary, position: s2 })
        .returning();
      for (let l = 0; l < section.lessons.length; l += 1) {
        const parsed = parseLessonSpec(section.lessons[l]);
        position += 1;
        await db.insert(lessons).values({
          courseId: courseRow.id,
          sectionId: sectionRow.id,
          title: parsed.title,
          kind: parsed.kind,
          minutes: parsed.minutes,
          position,
          isPreview: parsed.isPreview || (l === 0 && s2 === 0),
          notes:
            parsed.kind === "quiz"
              ? "Ten questions. Unlimited attempts — the explanations are the point."
              : "Workbook, source files and a short reflection prompt included with this lesson.",
        });
      }
    }

    existing.set(seedCourse.slug, {
      id: courseRow.id,
      slug: seedCourse.slug,
      priceCents: seedCourse.priceCents,
      listPriceCents: seedCourse.listPriceCents,
    });
    inserted += 1;
  }

  if (inserted > 0) {
    const reviewKeys = new Set(
      (await db.select({ courseId: reviews.courseId, email: reviews.email }).from(reviews)).map(
        (row) => `${row.courseId}:${row.email}`,
      ),
    );
    for (const review of REVIEW_SEED) {
      const row = existing.get(review.course);
      if (!row) continue;
      if (reviewKeys.has(`${row.id}:${review.email}`)) continue;
      await db.insert(reviews).values({
        courseId: row.id,
        email: review.email,
        authorName: review.author,
        rating: review.rating,
        title: review.title,
        body: review.body,
        helpful: review.helpful,
        createdAt: new Date(Date.now() - review.daysAgo * 86_400_000),
      });
    }

    const allCourses = await db.select({ id: courses.id }).from(courses);
    for (const course of allCourses) {
      const [agg] = await db
        .select({
          avg: sql<number>`coalesce(round(avg(rating) * 10), 0)::int`,
          count: sql<number>`count(*)::int`,
        })
        .from(reviews)
        .where(eq(reviews.courseId, course.id));
      await db
        .update(courses)
        .set({ ratingAvg: agg?.avg ?? 0, ratingCount: agg?.count ?? 0 })
        .where(eq(courses.id, course.id));
    }
  }

  return { repriced, inserted };
}

export const DEMO_LEARNER = { email: "learner@inkwell.dev", name: "Ada Whitfield" };
