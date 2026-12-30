import type { SVGProps } from "react";

// One solid set on a 24-unit grid: filled shapes with details cut out, and 3-unit round strokes where a shape is only a line.
type IconProps = SVGProps<SVGSVGElement> & { size?: number };
type BrandIconProps = { size?: number; className?: string };

function BrandAssetIcon({ src, size = 20, className = "", mono = false }: BrandIconProps & { src: string; mono?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`${mono ? "brand-mono" : "brand-asset"} ${className}`.trim()}
      style={{ [mono ? "maskImage" : "backgroundImage"]: `url(${src})`, height: size, width: size }}
    />
  );
}

export type SiteName = "reddit" | "linkedin" | "discord" | "github" | "notion" | "google-docs" | "slack" | "linear" | "figma";

export function SiteBrandIcon({ name, ...props }: BrandIconProps & { name: SiteName }) {
  return <BrandAssetIcon {...props} mono={name === "github"} src={`/brand/${name === "github" ? "github-mono" : name}.svg`} />;
}

export const GithubBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} mono src="/brand/github-mono.svg" />;
export const CargoBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/cargo.png" />;
export const NpmBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/npm.svg" />;
export const CratesIoBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/crates-io.png" />;
export const RustOfficialIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} mono src="/brand/rust-mono.svg" />;
export const ChromeColorBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/chrome.svg" />;
export const ClaudeBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/claude.svg" />;
export const CodexBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} mono src="/brand/codex.svg" />;
export const CursorBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} mono src="/brand/cursor-mono.svg" />;
export const OpenClawBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/openclaw.svg" />;
export const ExaBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/exa.svg" />;
export const TavilyBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/tavily.svg" />;
export const FirecrawlBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/firecrawl.png" />;
export const GoogleBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/google.svg" />;
export const BingBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/bing.svg" />;
export const BraveBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/brave.svg" />;
export const DuckDuckGoBrandIcon = (props: BrandIconProps) => <BrandAssetIcon {...props} src="/brand/duckduckgo.svg" />;

export const AGENTS = [
  { name: "Claude Code", Icon: ClaudeBrandIcon },
  { name: "Codex", Icon: CodexBrandIcon },
  { name: "Cursor", Icon: CursorBrandIcon },
  { name: "OpenClaw", Icon: OpenClawBrandIcon },
];
export const ENGINES = [
  { name: "Google", Icon: GoogleBrandIcon },
  { name: "Bing", Icon: BingBrandIcon },
  { name: "Brave", Icon: BraveBrandIcon },
  { name: "DuckDuckGo", Icon: DuckDuckGoBrandIcon },
];

function Icon({ size = 20, children, ...props }: IconProps) {
  return <svg aria-hidden="true" fill="currentColor" height={size} viewBox="0 0 24 24" width={size} {...props}>{children}</svg>;
}
const line = (d: string) => <path d={d} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} />;
const solid = (d: string) => <path clipRule="evenodd" d={d} fillRule="evenodd" />;

export const ArrowUpRightIcon = (props: IconProps) => <Icon {...props}>{line("M7.5 16.5 16.5 7.5M8.5 7h8.5v8.5")}</Icon>;
export const ArrowRightIcon = (props: IconProps) => <Icon {...props}>{line("M5 12h13M12.5 6l6 6-6 6")}</Icon>;
export const ArrowLeftIcon = (props: IconProps) => <Icon {...props}>{line("M19 12H6M11.5 6l-6 6 6 6")}</Icon>;
export const DownloadIcon = (props: IconProps) => <Icon {...props}>{line("M12 4v11M6.5 10l5.5 5.5L17.5 10M5 20.5h14")}</Icon>;
export const CheckIcon = (props: IconProps) => <Icon {...props}>{line("m5 12.8 4.5 4.5L19 7.5")}</Icon>;
export const PlusIcon = (props: IconProps) => <Icon {...props}>{line("M12 5v14M5 12h14")}</Icon>;
export const CopyIcon = (props: IconProps) => <Icon {...props}>{solid("M12 8h6.5a3.5 3.5 0 0 1 3.5 3.5v7a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 8 18.5V12a4 4 0 0 1 4-4ZM5.5 2h7A3.5 3.5 0 0 1 16 5.5V6h-4a6 6 0 0 0-6 6v4h-.5A3.5 3.5 0 0 1 2 12.5v-7A3.5 3.5 0 0 1 5.5 2Z")}</Icon>;
export const SearchIcon = (props: IconProps) => <Icon {...props}>{solid("M10.5 2.5a8 8 0 0 1 6.6 12.5l4 4a1.5 1.5 0 0 1-2.1 2.1l-4-4A8 8 0 1 1 10.5 2.5Zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z")}</Icon>;
export const GlobeIcon = (props: IconProps) => <Icon {...props}>{solid("M12 2.2c2.3 2.1 3.7 5.2 4 8.8H8c.3-3.6 1.7-6.7 4-8.8ZM12 21.8c2.3-2.1 3.7-5.2 4-8.8H8c.3 3.6 1.7 6.7 4 8.8ZM8.9 2.5C7.2 4.9 6.2 7.8 6 11H2.1c.4-4 3.1-7.3 6.8-8.5ZM15.1 2.5c1.7 2.4 2.7 5.3 2.9 8.5h3.9c-.4-4-3.1-7.3-6.8-8.5ZM8.9 21.5C7.2 19.1 6.2 16.2 6 13H2.1c.4 4 3.1 7.3 6.8 8.5ZM15.1 21.5c1.7-2.4 2.7-5.3 2.9-8.5h3.9c-.4 4-3.1 7.3-6.8 8.5Z")}</Icon>;
export const PackageIcon = (props: IconProps) => <Icon {...props}>{solid("M10.7 1.8a2.7 2.7 0 0 1 2.6 0l7.3 4L12 10.6 3.4 5.8l7.3-4ZM2.2 7.6 11 12.5v9.8l-7.3-4a2.9 2.9 0 0 1-1.5-2.5V7.6ZM21.8 7.6 13 12.5v9.8l7.3-4a2.9 2.9 0 0 0 1.5-2.5V7.6Z")}</Icon>;
export const DocumentIcon = (props: IconProps) => <Icon {...props}>{solid("M7.5 1.5H13V7a3 3 0 0 0 3 3h5v8.5a4 4 0 0 1-4 4H7.5a4 4 0 0 1-4-4v-13a4 4 0 0 1 4-4Zm.8 11.3a1.1 1.1 0 0 0 0 2.2h7.9a1.1 1.1 0 0 0 0-2.2H8.3Zm0 4a1.1 1.1 0 0 0 0 2.2h4.9a1.1 1.1 0 0 0 0-2.2H8.3ZM15 1.9 20.6 8H16a1 1 0 0 1-1-1V1.9Z")}</Icon>;
export const TerminalIcon = (props: IconProps) => <Icon {...props}>{solid("M6 3h12a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm1.9 4.9a1.2 1.2 0 0 0-1.7 1.7L8.6 12l-2.4 2.4a1.2 1.2 0 0 0 1.7 1.7l3.2-3.2a1.2 1.2 0 0 0 0-1.7L7.9 7.9Zm5.3 6.4a1.2 1.2 0 0 0 0 2.4h3.6a1.2 1.2 0 0 0 0-2.4h-3.6Z")}</Icon>;
export const KeyIcon = (props: IconProps) => <Icon {...props}>{solid("M15.5 1.5a7 7 0 0 0-6.7 9L2.6 16.7a2 2 0 0 0-.6 1.4V20a2 2 0 0 0 2 2h2.5a1 1 0 0 0 1-1v-1.5H9a1 1 0 0 0 1-1V17h1.5a1 1 0 0 0 .7-.3l1.3-1.5a7 7 0 1 0 2-13.7Zm1.7 7.3a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4Z")}</Icon>;
export const ShieldIcon = (props: IconProps) => <Icon {...props}>{solid("M10.9 1.7a3 3 0 0 1 2.2 0l5.7 2.2A2.5 2.5 0 0 1 20.5 6v5.5c0 5-3.2 8.9-7.7 10.7a2.2 2.2 0 0 1-1.6 0c-4.5-1.8-7.7-5.7-7.7-10.7V6a2.5 2.5 0 0 1 1.7-2.1l5.7-2.2Zm5.5 7.5a1.2 1.2 0 0 0-1.7-1.7l-3.9 3.9-1.5-1.5a1.2 1.2 0 0 0-1.7 1.7l2.350 2.350a1.2 1.2 0 0 0 1.7 0L16.4 9.2Z")}</Icon>;
export const PlugIcon = (props: IconProps) => <Icon {...props}>{solid("M8.5 1.5A1.5 1.5 0 0 1 10 3v3.5h4V3a1.5 1.5 0 0 1 3 0v3.5h1a1.5 1.5 0 0 1 1.5 1.5v2.5a7.5 7.5 0 0 1-6 7.350V21a1.5 1.5 0 0 1-3 0v-3.150a7.5 7.5 0 0 1-6-7.350V8A1.5 1.5 0 0 1 6 6.5h1V3a1.5 1.5 0 0 1 1.5-1.5Z")}</Icon>;
export const BracesIcon = (props: IconProps) => <Icon {...props}>{line("M9 4H8a3 3 0 0 0-3 3v2.3C5 11 4.2 12 2.8 12 4.2 12 5 13 5 14.7V17a3 3 0 0 0 3 3h1M15 4h1a3 3 0 0 1 3 3v2.3c0 1.7.8 2.7 2.2 2.7-1.4 0-2.2 1-2.2 2.7V17a3 3 0 0 1-3 3h-1")}</Icon>;
export const ListIcon = (props: IconProps) => <Icon {...props}>{solid("M4.5 3h1A2.5 2.5 0 0 1 8 5.5 2.5 2.5 0 0 1 5.5 8h-1A2.5 2.5 0 0 1 2 5.5 2.5 2.5 0 0 1 4.5 3Zm7 1h9a1.5 1.5 0 0 1 0 3h-9a1.5 1.5 0 0 1 0-3Zm-7 12h1a2.5 2.5 0 0 1 0 5h-1a2.5 2.5 0 0 1 0-5Zm7 1h9a1.5 1.5 0 0 1 0 3h-9a1.5 1.5 0 0 1 0-3Zm-7-7.5h1a2.5 2.5 0 0 1 0 5h-1a2.5 2.5 0 0 1 0-5Zm7 1h9a1.5 1.5 0 0 1 0 3h-9a1.5 1.5 0 0 1 0-3Z")}</Icon>;
export const PointerIcon = (props: IconProps) => <Icon {...props}>{solid("M4.9 2.3 20.6 8.5c1.6.7 1.5 2.9-.1 3.4l-6 1.7a1.5 1.5 0 0 0-1 1l-1.7 6c-.5 1.6-2.7 1.7-3.4.1L2.2 5A2.1 2.1 0 0 1 4.9 2.3Z")}</Icon>;
export const SparkIcon = (props: IconProps) => <Icon {...props}>{solid("M10.2 3.4a1.5 1.5 0 0 1 2.8 0l1.5 4a3.5 3.5 0 0 0 2.1 2.1l4 1.5a1.5 1.5 0 0 1 0 2.8l-4 1.5a3.5 3.5 0 0 0-2.1 2.1l-1.5 4a1.5 1.5 0 0 1-2.8 0l-1.5-4a3.5 3.5 0 0 0-2.1-2.1l-4-1.5a1.5 1.5 0 0 1 0-2.8l4-1.5a3.5 3.5 0 0 0 2.1-2.1l1.5-4Z")}</Icon>;
export const LockIcon = (props: IconProps) => <Icon {...props}>{solid("M12 1.5a5.5 5.5 0 0 0-5.5 5.5v2.1A4 4 0 0 0 3.5 13v5.5a4 4 0 0 0 4 4h9a4 4 0 0 0 4-4V13a4 4 0 0 0-3-3.9V7A5.5 5.5 0 0 0 12 1.5ZM14.5 9V7a2.5 2.5 0 0 0-5 0v2h5ZM12 13.5a1.5 1.5 0 0 1 1.5 1.5v1.5a1.5 1.5 0 0 1-3 0V15a1.5 1.5 0 0 1 1.5-1.5Z")}</Icon>;
export const NoCloudIcon = (props: IconProps) => <Icon {...props}>{solid("M9.2 4.7a6.5 6.5 0 0 1 9.1 4.6 5 5 0 0 1 2.9 8L9.2 4.7ZM6.3 7.1a6.5 6.5 0 0 0-.5 2.4A5 5 0 0 0 6.5 19.5h11.2L6.3 7.1Z")}{line("m3.5 3.5 17 17")}</Icon>;
