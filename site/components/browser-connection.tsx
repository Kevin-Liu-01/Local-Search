import "./browser-connection.css";
import type { ReactNode } from "react";
import { LocalSearchLogo } from "@/components/brand-logo";
import { CopyCommand } from "@/components/copy-command";
import { ChromeColorBrandIcon, LockIcon, PlusIcon, PointerIcon, ShieldIcon, SiteBrandIcon, type SiteName } from "@/components/icons";

const sites: { name: string; icon: SiteName }[] = [
  { name: "Slack", icon: "slack" },
  { name: "Notion", icon: "notion" },
  { name: "Reddit", icon: "reddit" },
  { name: "GitHub", icon: "github" },
  { name: "Linear", icon: "linear" },
  { name: "Figma", icon: "figma" },
  { name: "LinkedIn", icon: "linkedin" },
  { name: "Google Docs", icon: "google-docs" },
  { name: "Discord", icon: "discord" },
];

function Setup({ label, children }: { label: string; children: ReactNode }) {
  return <details className="choice__setup"><summary>{label}<PlusIcon size={20} /></summary><div>{children}</div></details>;
}
const Bar = ({ children }: { children: ReactNode }) => <p className="choice-window__bar"><ChromeColorBrandIcon size={34} /><b>{children}</b></p>;
// The agent at work, drawn as a pointer that carries the mark.
const AgentPointer = () => <span className="choice-pointer" aria-hidden="true"><PointerIcon size={44} /><span><LocalSearchLogo /></span></span>;

export function BrowserConnection() {
  return (
    <section className="browser-choice" id="browser-choice" aria-labelledby="browser-choice-title">
      <h2 id="browser-choice-title"><span className="solid solid--steel">Choose your browser.</span></h2>
      <div className="browser-choice__plates">
        <article className="choice choice--existing">
          <h3 className="solid solid--blue">Your own Chrome</h3>
          <p>Your agent uses the sites you are signed in to.</p>
          <div className="choice__picture">
            <div className="choice-window">
              <Bar>You</Bar>
              <ul className="choice-sites" aria-label="Example sites in your browser">
                {sites.map(({ name, icon }) => <li role="img" aria-label={name} key={icon}><SiteBrandIcon name={icon} size={44} /></li>)}
              </ul>
              <AgentPointer />
            </div>
            <div className="choice-ask"><ChromeColorBrandIcon size={40} /><b>Chrome asks you first</b><span aria-hidden="true"><i>Cancel</i><i>Allow</i></span></div>
          </div>
          <CopyCommand value="lsearch connect --existing" />
          <Setup label="How to connect">
            <ol>
              <li>In Chrome 144 or later, open <code>chrome://inspect/#remote-debugging</code> and turn on remote debugging.</li>
              <li>Run the command above. Approve the connection when Chrome asks.</li>
            </ol>
            <p>On macOS and Linux, you approve once and later commands reuse the connection. Run <code>lsearch disconnect</code> to end access without closing Chrome. Reconnecting asks for approval again.</p>
          </Setup>
        </article>

        <article className="choice choice--managed">
          <h3 className="solid solid--green">A separate profile</h3>
          <p>Your agent gets its own Chrome with its own logins.</p>
          <div className="choice__picture" aria-hidden="true">
            <div className="choice-window choice-window--back"><Bar>You</Bar><LockIcon size={76} /></div>
            <div className="choice-window choice-window--front">
              <Bar>Your agent</Bar>
              <ul className="choice-sites">
                {sites.slice(3, 5).map(({ icon }) => <li key={icon}><SiteBrandIcon name={icon} size={44} /></li>)}
                <li><PlusIcon size={34} /></li>
              </ul>
              <AgentPointer />
            </div>
          </div>
          <CopyCommand value="lsearch connect --managed" />
          <Setup label="How to set up">
            <ol>
              <li>Run the command above. It opens the separate profile in Chrome.</li>
              <li>In that browser, sign in to the sites your agent needs.</li>
            </ol>
            <p>Your own Chrome does not change. Logins last until you or the site sign out.</p>
          </Setup>
        </article>
      </div>
      <p className="browser-choice__promise"><ShieldIcon size={36} />lsearch never switches browsers. If yours disconnects, it tells you.</p>
    </section>
  );
}
