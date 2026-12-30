export const INSTALL_COMMANDS = {
  cargo: "cargo install local-search",
  npm: "npm install -g @kevinliu01/localsearch",
} as const;
export type Installer = keyof typeof INSTALL_COMMANDS;
