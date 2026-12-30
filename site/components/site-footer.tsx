import Link from "next/link";
import { LocalSearchLogo } from "@/components/brand-logo";
import { AUTHOR_URL, NPM_URL, REPOSITORY_URL } from "@/lib/seo";

export function SiteFooter({ docs = false }: { docs?: boolean }) {
  return (
    <footer className="site-footer">
      <Link className="brand" href={docs ? "/" : "#top"} aria-label="local-search home"><LocalSearchLogo /><span>local-search</span></Link>
      <nav aria-label="Footer">
        {docs && <a href={`${REPOSITORY_URL}/blob/main/docs/verification.md`}>Test record</a>}
        <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">{docs ? "Source code" : "GitHub"}</a>
        <a href={NPM_URL} target="_blank" rel="noreferrer">npm</a>
        <a href={AUTHOR_URL} target="_blank" rel="noreferrer">Kevin Liu</a>
      </nav>
      <p>The Rust logo is used under the <a href="https://rustfoundation.org/policy/rust-trademark-policy/" target="_blank" rel="noreferrer">Rust Foundation trademark policy</a>.</p>
    </footer>
  );
}
