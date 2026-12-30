import Link from "next/link";
import { AgentCopyButton } from "@/components/agent-copy-button";
import { BenchmarkComparison } from "@/components/benchmark-comparison";
import { BrowserConnection } from "@/components/browser-connection";
import { BrowserWorkflow } from "@/components/browser-workflow";
import { HeroBox } from "@/components/hero-box";
import { ArrowUpRightIcon, BracesIcon, ChromeColorBrandIcon, DocumentIcon, RustOfficialIcon } from "@/components/icons";
import { InstallPanel } from "@/components/install-panel";
import { InstallPill } from "@/components/install-pill";
import { JsonLd } from "@/components/json-ld";
import { Questions } from "@/components/questions";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { REPOSITORY_URL, STRUCTURED_DATA } from "@/lib/seo";

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader />
      <JsonLd data={STRUCTURED_DATA} />

      <main id="main">
        <section className="hero" id="top" aria-labelledby="hero-title">
          <h1 id="hero-title">Let your agent use your browser.</h1>
          <p className="hero__copy">Your agent can search, read pages and use the sites you are signed in to. You approve access.</p>
          <HeroBox />
          <div className="hero__actions">
            <AgentCopyButton />
            <Link className="button" href="/docs"><DocumentIcon size={22} /><span>Documentation</span></Link>
          </div>
          <ul className="hero__facts" aria-label="At a glance">
            <li><RustOfficialIcon size={24} />Rust CLI</li>
            <li><BracesIcon size={24} />Compact JSON</li>
            <li><ChromeColorBrandIcon size={24} />Your Chrome profile</li>
          </ul>
        </section>

        <section className="workflow-plate" id="workflow" aria-labelledby="workflow-title">
          <header>
            <h2 id="workflow-title">Your agent runs a command and your browser does the search.</h2>
            <p>lsearch sends the results back to your agent as compact JSON.</p>
          </header>
          <BrowserWorkflow />
        </section>

        <BrowserConnection />
        <BenchmarkComparison />
        <Questions />

        <section className="closing" aria-labelledby="closing-title">
          <div className="closing__copy">
            <h2 id="closing-title">Install <span>local-search</span></h2>
            <p>It is open source and needs no search API key.</p>
            <InstallPanel />
            <div className="closing__links">
              <Link className="button" href="/docs">Read the docs</Link>
              <a className="button" href={`${REPOSITORY_URL}/blob/main/SKILL.md`} target="_blank" rel="noreferrer">Get the agent skill<ArrowUpRightIcon size={18} /></a>
            </div>
          </div>
          <div className="closing__picture" aria-hidden="true" />
        </section>
      </main>

      <SiteFooter />
      <InstallPill />
    </>
  );
}
