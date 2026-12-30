import type { SVGProps } from "react";
import logo from "@/lib/logo.json";

// The same logo as a solid piece of metal, for the places that sign the page.
export const MetalLogo = () => <span className="logo-metal" aria-hidden="true" />;

// A search glass: the lens is the box's screen and the handle is the slash of /ls.
export function LocalSearchLogo({ screen = "var(--logo-screen, none)", ...props }: SVGProps<SVGSVGElement> & { screen?: string }) {
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${logo.width} ${logo.height}`} fill="currentColor" {...props}>
      <path d={logo.screen} fill={screen} />
      <path d={logo.handle} />
      <path d={logo.body} fillRule="evenodd" clipRule="evenodd" />
    </svg>
  );
}
