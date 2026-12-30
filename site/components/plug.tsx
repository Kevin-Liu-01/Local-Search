"use client";

import { useEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode } from "react";

// The spring is one picture cut into slices. Each slice leans more than the one below it, so the spring bends.
const SLICES = 9;
const FOOT = 9.2 / 11; // where the tile rests, as a share of the spring's height
const slices = Array.from({ length: SLICES }, (_, index) => {
  const up = Math.min(1, (index + 0.5) / SLICES / FOOT);
  return { "--at": index, "--up": up.toFixed(3), "--out": (up * up).toFixed(3) } as CSSProperties;
});

const PUSH = 330; // degrees a second
const STIFFNESS = 420;
const DRAG = 4.4;
const LIMIT = 24;
const STEP = 1 / 240;

// An agent plugged into the box. Pressing it pushes it away from the pointer and the spring brings it back.
export function Plug({ spot, on, children }: { spot: CSSProperties; on?: boolean; children: ReactNode }) {
  const plug = useRef<HTMLLIElement>(null);
  const motion = useRef({ bend: 0, speed: 0, frame: 0 });

  useEffect(() => {
    const state = motion.current;
    return () => cancelAnimationFrame(state.frame);
  }, []);

  function push(event: MouseEvent<HTMLElement>) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const state = motion.current;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    state.speed += event.clientX > left + width / 2 ? -PUSH : PUSH;
    if (state.frame) return;
    let last = performance.now();
    const swing = (now: number) => {
      for (let time = Math.min(0.05, (now - last) / 1000); time > 0; time -= STEP) {
        state.speed -= (STIFFNESS * state.bend + DRAG * state.speed) * STEP;
        state.bend = Math.max(-LIMIT, Math.min(LIMIT, state.bend + state.speed * STEP));
      }
      last = now;
      const still = Math.abs(state.bend) < 0.05 && Math.abs(state.speed) < 2;
      if (still) state.bend = state.speed = 0;
      plug.current?.style.setProperty("--bend", state.bend.toFixed(2));
      state.frame = still ? 0 : requestAnimationFrame(swing);
    };
    state.frame = requestAnimationFrame(swing);
  }

  return (
    <li className="plug" ref={plug} data-on={on || undefined} style={spot}>
      <span className="plug__spring" aria-hidden="true">{slices.map((style, index) => <i key={index} style={style} />)}</span>
      <span className="plug__tile" onClick={push}>{children}</span>
    </li>
  );
}
