"use client";

import { CargoBrandIcon, CheckIcon, CopyIcon, NpmBrandIcon, SparkIcon } from "@/components/icons";
import { chooseInstaller, useInstaller } from "@/lib/install";
import { INSTALLERS, type Installer } from "@/lib/install-commands";
import { Fragment, type ComponentType } from "react";
import type { CopyState } from "@/lib/use-copy";

const managers: { id: Installer; name: string; Icon: ComponentType<{ size?: number }> }[] = [
  { id: "cargo", name: "Cargo", Icon: CargoBrandIcon },
  { id: "npm", name: "npm", Icon: NpmBrandIcon },
  { id: "agent", name: "Agent", Icon: SparkIcon },
];

export function CopyKey({ state, onPress, label }: { state: CopyState; onPress: () => void; label: string }) {
  const copied = state === "copied";
  return (
    <button type="button" className="copy-key" data-copied={copied} onClick={onPress} aria-label={label}>
      <span className="copy-key__icon"><CopyIcon size={24} /><CheckIcon size={24} /></span>
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

// The install display: three ways to install, the command or prompt each one needs and the Copy key.
export function InstallControl({ state, runs, copy }: { state: CopyState; runs: number; copy: (text: string) => void }) {
  const installer = useInstaller();
  const { shown, copied, paste } = INSTALLERS[installer];
  return (
    <div className="install" data-installer={installer}>
      {runs > 0 && <span className="install__glow" key={runs} aria-hidden="true"><span className="install__wave" /></span>}
      <div className="install__choice" role="group" aria-label="Choose how to install">
        <span className="install__thumb" aria-hidden="true" />
        {managers.map(({ id, name, Icon }) => (
          <button key={id} type="button" aria-pressed={installer === id} onClick={() => chooseInstaller(id)}><Icon size={22} />{name}</button>
        ))}
      </div>
      <code className="install__command">{shown.split(" ").map((word) => <Fragment key={word}><span>{word}</span> </Fragment>)}</code>
      <CopyKey state={state} onPress={() => copy(copied)} label={installer === "agent" ? "Copy the setup prompt for your agent" : `Copy install command: ${shown}`} />
      <p className={state === "failed" ? "install__failed" : "sr-only"} role="status">
        {state === "copied" ? paste : state === "failed" ? "Could not copy. Select the command and copy it." : ""}
      </p>
    </div>
  );
}
