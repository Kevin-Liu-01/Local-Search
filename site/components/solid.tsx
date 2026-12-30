import "./solid.css";

// A word of the heading as glossy letters. scripts/hero-box/letters.js draws the picture in the same font and size,
// and it lies exactly over the live word, which shows until the picture has loaded.
export const Solid = ({ word }: { word: "agent" | "browser" }) => <span className={`solid solid--${word}`}>{word}</span>;
