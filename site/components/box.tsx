import "./box.css";
import type { CSSProperties, ReactNode } from "react";
import { ENGINES } from "@/components/icons";
import views from "@/lib/box-views.json";

type Spot = { left: number; top: number; width: number; height?: number };

// scripts/hero-box/render.mjs draws the box wide and tall, and records where its parts sit in each picture.
export function place(wide: Spot, tall: Spot) {
  const vars: Record<string, string> = {};
  for (const [name, spot] of [["w", wide], ["t", tall]] as const) {
    for (const key of ["left", "top", "width", "height"] as const) if (spot[key] !== undefined) vars[`--${name}-${key}`] = `${spot[key]}%`;
  }
  return vars as CSSProperties;
}
export const plugSpot = (index: number) => place(views.wide.plugs[index], views.tall.plugs[index]);

// The picture of the box with live parts on its glass, readout and lamps. `tall` stacks it on phones.
export function Box({ tall = false, runs = 0, lit, plugs, glass, readout, className = "", id }: {
  tall?: boolean;
  runs?: number;
  lit?: number;
  plugs: ReactNode;
  glass: ReactNode;
  readout: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={`box ${tall ? "box--tall" : ""} ${className}`} id={id} style={{ "--w-ratio": views.wide.ratio, "--t-ratio": views.tall.ratio } as CSSProperties}>
      <div className="box__picture" aria-hidden="true" />
      {plugs}
      <div className="box__part box__glass" style={place(views.wide.screen, views.tall.screen)}>{glass}</div>
      <div className="box__part box__readout" style={place(views.wide.side, views.tall.side)}>{readout}</div>
      <ul className="box__lamps" aria-label="Searches with these engines">
        {ENGINES.map(({ name, Icon }, index) => (
          <li key={name} data-lit={lit === undefined ? undefined : lit === index} style={{ ...place(views.wide.lamps[index], views.tall.lamps[index]), "--i": index } as CSSProperties}>
            {runs > 0 && (lit === undefined || lit === index) && <i key={runs} aria-hidden="true" />}
            <Icon size={26} /><span className="sr-only">{name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
