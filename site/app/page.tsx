import Link from "next/link";
import { BenchmarkComparison } from "@/components/benchmark-comparison";
import { BrowserConnection } from "@/components/browser-connection";
import { BrowserWorkflow } from "@/components/browser-workflow";
import { HeroBox } from "@/components/hero-box";
import { ArrowUpRightIcon } from "@/components/icons";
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
          <h1 className="solid solid--steel" id="hero-title">Let your agent use your browser.</h1>
          <p className="hero__copy">It can search, read pages and use the sites you are signed in to. You approve access.</p>
          <HeroBox />
        </section>

        <section className="workflow-plate" id="workflow" aria-labelledby="workflow-title">
          <h2 className="solid solid--aqua" id="workflow-title">You ask. Chrome does the work.</h2>
          <BrowserWorkflow />
        </section>

        <BrowserConnection />
        <BenchmarkComparison />
        <Questions />

        <section className="closing" aria-labelledby="closing-title">
          <div className="closing__copy">
            <h2 className="solid solid--bronze" id="closing-title">Install <span>local-search</span></h2>
            <p>Free, open source and no search API key.</p>
            <InstallPanel />
            <div className="closing__links">
              <Link className="button" href="/docs">Read the docs</Link>
              <a className="button" href={`${REPOSITORY_URL}/blob/main/SKILL.md`} target="_blank" rel="noreferrer">Agent skill<ArrowUpRightIcon size={18} /></a>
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
