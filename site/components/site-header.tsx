import Link from "next/link";
import { LocalSearchLogo } from "@/components/brand-logo";
import { CratesIoBrandIcon, GithubBrandIcon, NpmBrandIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { CRATE_URL, NPM_URL, REPOSITORY_URL } from "@/lib/seo";

export function SiteHeader({ docs = false }: { docs?: boolean }) {
  const home = docs ? "/" : "";
  return (
    <header className="site-header">
      <Link className="brand" href={docs ? "/" : "#top"} aria-label="local-search home"><LocalSearchLogo /><span>local-search</span></Link>
      <nav aria-label="Main navigation">
        <a href={`${home}#demo`}>Demo</a>
        <a href={`${home}#benchmarks`}>Benchmarks</a>
        <a href={`${home}#faq`}>FAQ</a>
        <Link href="/docs" aria-current={docs ? "page" : undefined}>Docs</Link>
      </nav>
      <div className="site-header__actions">
        <ThemeToggle />
        <a className="round" href={REPOSITORY_URL} target="_blank" rel="noreferrer" aria-label="View local-search on GitHub" title="GitHub"><GithubBrandIcon size={24} /></a>
        <a className="round" href={NPM_URL} target="_blank" rel="noreferrer" aria-label="View local-search on npm" title="npm"><NpmBrandIcon size={26} /></a>
        <a className="round round--crates" href={CRATE_URL} target="_blank" rel="noreferrer" aria-label="View local-search on crates.io" title="crates.io"><CratesIoBrandIcon size={28} /></a>
      </div>
    </header>
  );
}
