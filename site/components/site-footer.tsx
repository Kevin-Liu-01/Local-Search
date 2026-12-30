import Link from "next/link";
import "./site-footer.css";
import { ArrowUpRightIcon, CratesIoBrandIcon, DocumentIcon, GithubBrandIcon, NpmBrandIcon } from "@/components/icons";
import { AUTHOR_URL, CRATE_URL, NPM_URL, REPOSITORY_URL } from "@/lib/seo";

const links = [
  { name: "GitHub", href: REPOSITORY_URL, Icon: GithubBrandIcon },
  { name: "npm", href: NPM_URL, Icon: NpmBrandIcon },
  { name: "crates.io", href: CRATE_URL, Icon: CratesIoBrandIcon },
];

export function SiteFooter({ docs = false }: { docs?: boolean }) {
  return (
    <footer className="site-footer" id="footer">
      <nav className="footer-links" aria-label="Footer">
        <Link href={docs ? "/" : "/docs"}><DocumentIcon size={64} /><span>{docs ? "Home" : "Docs"}<ArrowUpRightIcon size={26} /></span></Link>
        {links.map(({ name, href, Icon }) => <a key={name} href={href} target="_blank" rel="noreferrer"><Icon size={68} /><span>{name}<ArrowUpRightIcon size={26} /></span></a>)}
      </nav>
      <Link className="footer-name" href={docs ? "/" : "#top"}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the site is a static export */}
        <img src="/hero/name-silver.webp" width={2400} height={342} alt="local-search home" loading="lazy" decoding="async" />
      </Link>
      <div className="footer-small">
        <p>Made by <a href={AUTHOR_URL} target="_blank" rel="noreferrer">Kevin Liu</a>. MIT licensed.</p>
        {docs && <p><a href={`${REPOSITORY_URL}/blob/main/docs/verification.md`}>Test record</a></p>}
        <p>The Rust logo is used under the <a href="https://rustfoundation.org/policy/rust-trademark-policy/" target="_blank" rel="noreferrer">Rust Foundation trademark policy</a>.</p>
      </div>
    </footer>
  );
}
