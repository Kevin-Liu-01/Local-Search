"use client";

import "./questions.css";
import { useState, type ReactNode } from "react";
import { LocalSearchLogo } from "@/components/brand-logo";
import { AGENTS, ArrowRightIcon, ChromeColorBrandIcon, ClaudeBrandIcon, ENGINES, KeyIcon, NoCloudIcon, PlusIcon } from "@/components/icons";
import { FAQS } from "@/lib/seo";

type Question = (typeof FAQS)[number]["question"];
// Every answer takes the space of the longest one, so all rows open to one height.
const longest = FAQS.reduce((most, { answer }) => answer.length > most.length ? answer : most, "");
const marks = (list: typeof AGENTS) => <span className="answer-marks">{list.map(({ name, Icon }) => <span key={name}><Icon size={64} /></span>)}</span>;

// Keyed by question, so a new order never mixes up the pictures.
const pictures: Record<Question, ReactNode> = {
  "What is local-search?": <span className="answer-chain"><span><ClaudeBrandIcon size={70} /></span><ArrowRightIcon size={44} /><span className="answer-chain__box"><LocalSearchLogo /></span><ArrowRightIcon size={44} /><span><ChromeColorBrandIcon size={70} /></span></span>,
  "Can it use my logins?": <span className="answer-chain"><span><ChromeColorBrandIcon size={90} /></span><KeyIcon size={130} /></span>,
  "Which agents work with it?": marks(AGENTS),
  "Which search engines can I use?": marks(ENGINES),
  "Does it bypass logins or CAPTCHAs?": <span className="answer-word solid solid--blue">No</span>,
  "Where does my data go?": <NoCloudIcon size={230} />,
  "How small and fast is it?": <span className="answer-word solid solid--aqua">1.36 MB</span>,
  "Is it free and open source?": <span className="answer-word solid solid--green">$0</span>,
};

export function Questions() {
  const [open, setOpen] = useState<Question>(FAQS[0].question);
  return (
    <section className="questions" id="faq" aria-labelledby="faq-title">
      <h2 id="faq-title"><span className="solid solid--steel">Common questions</span></h2>
      <div className="questions__display" aria-hidden="true">
        {FAQS.map(({ question }) => <span key={question} data-on={open === question}>{pictures[question]}</span>)}
      </div>
      <div className="questions__list">
        {FAQS.map(({ question, answer }, index) => (
          <details key={question} name="faq" open={index === 0} onToggle={(event) => { if (event.currentTarget.open) setOpen(question); }}>
            <summary>{question}<PlusIcon size={24} /></summary>
            <div className="questions__answer" data-longest={longest}><p>{answer.split(/(--\w+)/).map((part, at) => at % 2 ? <code key={part}>{part}</code> : part)}</p></div>
          </details>
        ))}
      </div>
    </section>
  );
}
