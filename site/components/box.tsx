import "./box.css";
import type { CSSProperties, ReactNode } from "react";
import { ENGINES } from "@/components/icons";
import views from "@/lib/box-views.json";

type Spot = { left: number; top: number; width: number; height?: number };

// scripts/hero-box/render.mjs draws the box and records where its parts sit in each picture.
function place(wide: Spot, tall: Spot) {
  const vars: Record<string, string> = {};
  for (const [name, spot] of [["w", wide], ["t", tall]] as const) {
    for (const key of ["left", "top", "width", "height"] as const) if (spot[key] !== undefined) vars[`--${name}-${key}`] = `${spot[key]}%`;
  }
  return vars as CSSProperties;
}
// The hero's box stacks on phones. The demo's keeps one shape and has lamps large enough to press.
const pictures = { hero: [views.wide, views.tall], demo: [views.demo, views.demo] } as const;
type View = keyof typeof pictures;
const spots = (view: View, find: (picture: typeof views.wide) => Spot) => place(find(pictures[view][0]), find(pictures[view][1]));
// --w-unit and --t-unit are one unit of the box's model at that plug, which is 18 units wide.
export function plugSpot(view: View, index: number) {
  const [wide, tall] = pictures[view].map(({ plugs }) => `${plugs[index].width / 18}cqw`);
  return { ...spots(view, ({ plugs }) => plugs[index]), "--w-unit": wide, "--t-unit": tall } as CSSProperties;
}

// The picture of the box with live parts on its glass, readout and lamps. With `onEngine` the lamps are buttons.
export function Box({ view, runs = 0, lit, onEngine, plugs, glass, readout, className = "", id }: {
  view: View;
  runs?: number;
  lit?: number;
  onEngine?: (index: number) => void;
  plugs: ReactNode;
  glass: ReactNode;
  readout: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={`box box--${view} ${className}`} id={id} style={{ "--w-ratio": pictures[view][0].ratio, "--t-ratio": pictures[view][1].ratio } as CSSProperties}>
      <div className="box__picture" aria-hidden="true" />
      {plugs}
      <div className="box__part box__glass" style={spots(view, ({ screen }) => screen)}>{glass}</div>
      <div className="box__part box__readout" style={spots(view, ({ side }) => side)}>{readout}</div>
      <ul className="box__lamps" aria-label={onEngine ? "Choose a search engine" : "Searches with these engines"}>
        {ENGINES.map(({ name, Icon }, index) => (
          <li key={name} data-lit={lit === index || undefined} style={{ ...spots(view, ({ lamps }) => lamps[index]), "--i": index } as CSSProperties}>
            {runs > 0 && (lit === undefined || lit === index) && <i key={runs} aria-hidden="true" />}
            {onEngine
              ? <button type="button" aria-label={name} aria-pressed={lit === index} onClick={() => onEngine(index)}><Icon size={26} /></button>
              : <><Icon size={26} /><span className="sr-only">{name}</span></>}
          </li>
        ))}
      </ul>
    </div>
  );
}
