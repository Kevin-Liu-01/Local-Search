"use client";

import "./questions.css";
import { useState, type ReactNode } from "react";
import { LocalSearchLogo } from "@/components/brand-logo";
import { AGENTS, ChromeColorBrandIcon, ENGINES, KeyIcon, PlusIcon, RustOfficialIcon, ShieldIcon } from "@/components/icons";
import { FAQS } from "@/lib/seo";

type Question = (typeof FAQS)[number]["question"];
const marks = (list: typeof AGENTS) => <span className="answer-marks">{list.map(({ name, Icon }) => <span key={name}><Icon size={64} /></span>)}</span>;

// Keyed by question, so a new order never mixes up the pictures.
const pictures: Record<Question, ReactNode> = {
  "What is local-search?": <LocalSearchLogo className="answer-logo" />,
  "Can it use my logins?": <span className="answer-pair"><ChromeColorBrandIcon size={150} /><KeyIcon size={120} /></span>,
  "Which agents work with it?": marks(AGENTS),
  "Which search engines can I use?": marks(ENGINES),
  "Does it bypass logins or CAPTCHAs?": <span className="answer-word">No</span>,
  "Where does my data go?": <ShieldIcon size={200} />,
  "How small and fast is it?": <span className="answer-word"><RustOfficialIcon size={72} />1.36 MB</span>,
  "Is it free and open source?": <span className="answer-word">MIT</span>,
};

export function Questions() {
  const [open, setOpen] = useState<Question>(FAQS[0].question);
  return (
    <section className="questions" id="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">Common questions</h2>
      <div className="questions__display" aria-hidden="true">
        {FAQS.map(({ question }) => <span key={question} data-on={open === question}>{pictures[question]}</span>)}
      </div>
      <div className="questions__list">
        {FAQS.map(({ question, answer }, index) => (
          <details key={question} name="faq" open={index === 0} onToggle={(event) => { if (event.currentTarget.open) setOpen(question); }}>
            <summary>{question}<PlusIcon size={24} /></summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
