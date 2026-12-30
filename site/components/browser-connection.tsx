import "./browser-connection.css";
import type { ReactNode } from "react";
import { LocalSearchLogo } from "@/components/brand-logo";
import { CopyCommand } from "@/components/copy-command";
import { CheckIcon, ChromeColorBrandIcon, KeyIcon, PlusIcon, ShieldIcon, SiteBrandIcon, type SiteName } from "@/components/icons";

const siteExamples: { category: string; sites: { name: string; icon: SiteName }[] }[] = [
  { category: "Communities", sites: [
    { name: "Reddit", icon: "reddit" },
    { name: "LinkedIn", icon: "linkedin" },
    { name: "Discord", icon: "discord" },
  ] },
  { category: "Docs", sites: [
    { name: "GitHub", icon: "github" },
    { name: "Notion", icon: "notion" },
    { name: "Google Docs", icon: "google-docs" },
  ] },
  { category: "Work apps", sites: [
    { name: "Slack", icon: "slack" },
    { name: "Linear", icon: "linear" },
    { name: "Figma", icon: "figma" },
  ] },
];

function Setup({ label, children }: { label: string; children: ReactNode }) {
  return <details className="choice__setup"><summary>{label}<PlusIcon size={20} /></summary><div>{children}</div></details>;
}

export function BrowserConnection() {
  return (
    <section className="browser-choice" id="browser-choice" aria-labelledby="browser-choice-title">
      <h2 id="browser-choice-title">Choose your browser.</h2>
      <div className="browser-choice__plates">
        <article className="choice choice--existing">
          <h3>Your own Chrome</h3>
          <p>Your agent uses the sites you are already signed in to.</p>
          <CopyCommand value="lsearch connect --existing" />
          <Setup label="How to connect">
            <ol>
              <li>In Chrome 144 or later, open <code>chrome://inspect/#remote-debugging</code> and turn on remote debugging.</li>
              <li>Run the command above. Approve the connection when Chrome asks.</li>
            </ol>
            <p>On macOS and Linux, you approve once and later commands reuse the connection. Run <code>lsearch disconnect</code> to end access without closing Chrome. Reconnecting asks for approval again.</p>
          </Setup>
          <div className="choice__picture">
            <div className="choice-window">
              <div className="choice-window__bar"><ChromeColorBrandIcon size={34} /><b>Your Chrome</b><span><CheckIcon size={18} />Signed in</span></div>
              <div className="choice-sites" role="list" aria-label="Example sites in your browser">
                {siteExamples.map(({ category, sites }) => (
                  <div role="listitem" key={category}>
                    <b>{category}</b>
                    <div>{sites.map(({ name, icon }) => <span role="img" aria-label={name} title={name} key={icon}><SiteBrandIcon name={icon} size={36} /></span>)}</div>
                  </div>
                ))}
              </div>
            </div>
            <p className="choice__note"><ShieldIcon size={22} />Chrome asks for your approval</p>
          </div>
        </article>

        <article className="choice choice--managed">
          <h3>A separate profile</h3>
          <p>Your agent gets its own browser profile. You sign in there once.</p>
          <CopyCommand value="lsearch connect --managed" />
          <Setup label="How to set up">
            <ol>
              <li>Run the command above. It opens the separate profile in Chrome.</li>
              <li>In that browser, sign in to the sites your agent needs.</li>
            </ol>
            <p>Your own Chrome does not change. Logins last until you or the site sign out.</p>
          </Setup>
          <div className="choice__picture" aria-hidden="true">
            <div className="choice-window choice-window--back"><div className="choice-window__bar"><ChromeColorBrandIcon size={34} /><b>Your Chrome</b></div></div>
            <div className="choice-window choice-window--front"><div className="choice-window__bar"><ChromeColorBrandIcon size={34} /><b>Agent profile</b></div><LocalSearchLogo /></div>
            <p className="choice__note"><KeyIcon size={22} />Its own logins, saved on your machine</p>
          </div>
        </article>
      </div>
      <p className="browser-choice__promise"><ShieldIcon size={32} /><span><strong>lsearch saves your choice.</strong> If that browser disconnects, lsearch tells you. It never switches to another browser.</span></p>
    </section>
  );
}
