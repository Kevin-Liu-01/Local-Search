// The one origin every self-URL uses, as a literal: a deployment's env or host never moves the canonical URLs.
export const SITE_URL = "https://localsearch.kevinliu.studio";
export const SITE_LAST_UPDATED = "2026-12-30";
export const RELEASE_VERSION = "0.4.0";
export const SITE_NAME = "local-search";
export const SITE_TITLE = "local-search: a local browser API for AI agents";
export const SITE_DESCRIPTION = "Let your agent search, read pages and use signed-in sites through your browser. Use your everyday Chrome or a separate profile. Your logins stay in the browser.";
export const SOCIAL_TITLE = "A local browser API for agents";
export const SOCIAL_DESCRIPTION = "Let your agent search, read pages and use signed-in sites through your local browser. You choose the profile and the sites it can reach.";
export const SOCIAL_IMAGE_ALT = "Let your agent use your browser. The local-search box shows the command cargo install local-search. Claude Code, Codex, Cursor and OpenClaw connect to it, and it searches with Google, Bing, Brave and DuckDuckGo.";

export const REPOSITORY_URL = "https://github.com/Kevin-Liu-01/Local-Search";
export const CRATE_URL = "https://crates.io/crates/local-search";
export const NPM_URL = "https://www.npmjs.com/package/@kevinliu01/localsearch";
export const AUTHOR_URL = "https://www.kevinliu.studio";
// The Person on www.kevinliu.studio has this @id, so search engines read one author across Kevin's sites.
export const AUTHOR_ID = `${AUTHOR_URL}/#kevin`;
export const AUTHOR_GITHUB_URL = "https://github.com/Kevin-Liu-01";
export const AUTHOR_X_URL = "https://x.com/kevskgs";
export const AUTHOR_LINKEDIN_URL = "https://www.linkedin.com/in/kevin-liu-princeton";

export const RELEASE_AUDIT = {
  date: "2026-12-30",
  platform: "arm64 macOS (aarch64-apple-darwin)",
  binaryBytes: 1_355_968,
  startupMedianMs: 10.48,
  startupSamples: 200,
} as const;

export const FAQS = [
  {
    question: "What is local-search?",
    answer: "local-search is a command-line tool that lets agents search the web, read pages, extract data and use websites through Chrome or Chromium on your machine.",
  },
  {
    question: "Can it use my logins?",
    answer: "Yes. Connect your everyday Chrome once on macOS or Linux and approve it in Chrome. Later commands reuse that connection until you run lsearch disconnect. You can also sign in to a separate profile that only your agent uses.",
  },
  {
    question: "Which agents work with it?",
    answer: "It works with Claude Code, Codex, Cursor, OpenClaw and any other agent that can run a shell command. Results come back as compact JSON.",
  },
  {
    question: "Which search engines can I use?",
    answer: "You can use Google, Bing, Brave or DuckDuckGo. Pick one with --engine. Each returns the same JSON fields: rank, title, URL, domain and snippet.",
  },
  {
    question: "Does it bypass logins or CAPTCHAs?",
    answer: "No. Your account still needs access. If a site blocks a search or asks for verification, local-search reports it.",
  },
  {
    question: "Where does my data go?",
    answer: "Your browser sends cookies to the sites you visit. local-search has no hosted service. Page content goes to your agent and may reach its model provider. Connect only the accounts you trust your agent with.",
  },
  {
    question: "How small and fast is it?",
    answer: "The 0.4.0 binary is 1.36 MB on arm64 macOS. It starts in 10.5 ms, the median of 200 launches on a busy Mac on December 30, 2026. Version 0.3.0 took 9.9 ms in the same test.",
  },
  {
    question: "Is it free and open source?",
    answer: "Yes. local-search is MIT licensed, with no subscription or per-search fee. You need Chrome or Chromium and an internet connection. Each site’s terms still apply.",
  },
] as const;

export const KEYWORDS = [
  "browser search API",
  "browser API for agents",
  "local browser API",
  "authenticated browser automation",
  "AI agent browser access",
  "local search API",
  "AI agent web search",
  "coding agent search",
  "Claude Code web search",
  "OpenAI Codex web search",
  "Cursor web search",
  "Rust search CLI",
  "structured search JSON",
  "Chrome search automation",
  "Google search CLI",
  "Bing search CLI",
  "DuckDuckGo search CLI",
  "Brave Search CLI",
  "search API without API key",
  "search API alternatives",
  "local browser search",
  "tiny Rust CLI",
  "no API key web search",
];

export const AUTHOR_PERSON = {
  "@type": "Person",
  "@id": AUTHOR_ID,
  name: "Kevin Liu",
  url: AUTHOR_URL,
  sameAs: [AUTHOR_GITHUB_URL, AUTHOR_X_URL, AUTHOR_LINKEDIN_URL],
  knowsAbout: ["Rust", "browser automation", "AI coding agents", "structured web search"],
};

export const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    AUTHOR_PERSON,
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/icon-512.png`,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      alternateName: "lsearch",
      description: SITE_DESCRIPTION,
      inLanguage: "en-US",
      author: { "@id": AUTHOR_ID },
      creator: { "@id": AUTHOR_ID },
    },
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/#webpage`,
      url: SITE_URL,
      name: SITE_TITLE,
      description: SITE_DESCRIPTION,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      mainEntity: { "@id": `${SITE_URL}/#software` },
      about: [
        { "@type": "Thing", name: "Local browser API" },
        { "@type": "Thing", name: "AI coding agents" },
        { "@type": "Thing", name: "Structured web search" },
      ],
      author: { "@id": AUTHOR_ID },
      dateModified: SITE_LAST_UPDATED,
      inLanguage: "en-US",
      hasPart: [
        { "@id": `${SITE_URL}/#benchmarks` },
        { "@id": `${SITE_URL}/#faq` },
      ],
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      name: SITE_NAME,
      alternateName: ["lsearch", "local-search CLI"],
      description: SITE_DESCRIPTION,
      applicationCategory: "DeveloperApplication",
      applicationSubCategory: "Local browser API for AI agents",
      softwareVersion: RELEASE_VERSION,
      operatingSystem: "macOS, Linux, and Windows with Chrome or Chromium",
      runtimePlatform: "Chrome or Chromium",
      downloadUrl: [CRATE_URL, NPM_URL],
      installUrl: [CRATE_URL, NPM_URL],
      license: "https://opensource.org/license/mit",
      isAccessibleForFree: true,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: CRATE_URL,
      },
      featureList: [
        "One local browser interface for shell-capable agents",
        "Readable page extraction and structured record extraction",
        "Browser-authenticated requests through the local Chrome profile you choose",
        "One local CLI across four public search engines",
        "Structured Google, Bing, DuckDuckGo, and Brave Search results",
        "Stable JSON output for coding agents",
        "Existing Chrome with approval or a separate persistent local profile",
        "Optional page content extraction",
        "No hosted search API key or metered search bill",
        "1.36 MB arm64 macOS release binary",
      ],
      additionalProperty: [
        {
          "@type": "PropertyValue",
          name: "arm64 macOS release binary size",
          value: RELEASE_AUDIT.binaryBytes,
          unitText: "bytes",
          measurementTechnique: "Cargo release build with fat LTO, opt-level z, symbol stripping, panic abort, and one codegen unit",
        },
        {
          "@type": "PropertyValue",
          name: "Median warm CLI process startup",
          value: RELEASE_AUDIT.startupMedianMs,
          unitText: "milliseconds",
          measurementTechnique: `${RELEASE_AUDIT.startupSamples} alternating warm lsearch --version process launches on ${RELEASE_AUDIT.platform}`,
        },
      ],
      author: { "@id": AUTHOR_ID },
      sameAs: [REPOSITORY_URL, CRATE_URL, NPM_URL],
      subjectOf: { "@id": `${SITE_URL}/#benchmarks` },
    },
    {
      "@type": "SoftwareSourceCode",
      "@id": `${SITE_URL}/#source`,
      name: "local-search source code",
      description: "MIT-licensed Rust source code for the local-search browser API for agents.",
      codeRepository: REPOSITORY_URL,
      programmingLanguage: "Rust",
      runtimePlatform: "Chrome or Chromium",
      version: RELEASE_VERSION,
      dateModified: SITE_LAST_UPDATED,
      license: "https://opensource.org/license/mit",
      author: { "@id": AUTHOR_ID },
      targetProduct: { "@id": `${SITE_URL}/#software` },
    },
    {
      "@type": "Dataset",
      "@id": `${SITE_URL}/#benchmarks`,
      name: "local-search benchmark and native release audit",
      description: "Recorded token, reliability, latency, cost, release-binary size, and CLI startup measurements for local-search.",
      url: `${SITE_URL}/#benchmarks`,
      dateModified: RELEASE_AUDIT.date,
      creator: { "@id": AUTHOR_ID },
      license: "https://opensource.org/license/mit",
      measurementTechnique: "Public Rust benchmark runners plus alternating warm process-launch timing; qualifications and environment are included with each measurement.",
      variableMeasured: [
        "visible agent context tokens",
        "requested search depth fulfilled",
        "median search latency",
        "hosted API usage",
        "release binary bytes",
        "warm CLI process startup milliseconds",
      ],
      distribution: {
        "@type": "DataDownload",
        encodingFormat: "application/json",
        contentUrl: `${SITE_URL}/benchmarks.json`,
      },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      url: `${SITE_URL}/#faq`,
      mainEntity: FAQS.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: {
          "@type": "Answer",
          text: answer,
        },
      })),
    },
  ],
};
