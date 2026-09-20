import type { PerOs } from "@/lib/docs/os";

/**
 * The coding agents a founder can hand the plan to.
 *
 * This exists because of a specific dead end. The Build this panel produces a prompt and a
 * Copy button, and for anyone who has not used a coding agent the obvious next question —
 * paste it WHERE? — had no answer anywhere in the product. A prompt with nowhere to go is
 * not a handoff.
 *
 * So every agent here is documented to the same end point: installed, signed in, and open
 * inside an empty folder with the cursor blinking. That is where the Build this prompt
 * takes over, and it is the step every vendor's own quickstart assumes you already know.
 *
 * Commands are transcribed from each vendor's own documentation rather than remembered.
 * They are the one thing on this page that a reader cannot debug, so when a vendor changes
 * an install route, this file is what needs editing — not a paragraph elsewhere.
 *
 * Sources, checked 2026-09-21:
 *   Claude Code — code.claude.com/docs/en/setup
 *   Cursor      — cursor.com/docs/get-started/installation
 *   Codex       — github.com/openai/codex, learn.chatgpt.com/docs/codex/cli
 */

export type AgentStep = {
  title: string;
  /** Prose. Optional, because some steps are only a command. */
  body?: string;
  /** A command that differs per OS, or one string when it does not. */
  command?: PerOs<string | null> | string;
  /** A caveat that applies to one OS only — where the terminal differs, mostly. */
  note?: PerOs<string | null>;
  /** For a step you do by downloading or clicking rather than typing. */
  link?: { label: string; href: string };
  /** A keyboard shortcut, shown per OS. */
  shortcut?: PerOs<string>;
};

export type CodingAgent = {
  /** Widened here, narrowed to a union at the catalogue below — see `AgentId`. */
  id: string;
  name: string;
  vendor: string;
  /** One line, aimed at someone choosing between the three for the first time. */
  pitch: string;
  /**
   * Whether the founder ends up in a terminal or in an application window.
   *
   * The single fact that decides this for a non-technical reader, so it is a field rather
   * than a sentence buried in the pitch — it renders as a badge on the card.
   */
  surface: "terminal" | "app";
  /** What they need to have paid for, stated before they install anything. */
  account: string;
  steps: readonly AgentStep[];
  docs: string;
};

/**
 * Make a folder and open a terminal in it.
 *
 * Shared, because all three agents need it and it is the step that is missing everywhere
 * else. "Open your project" assumes a project; there isn't one yet — the scaffold command
 * inside the prompt is what creates it, and it needs an empty folder to run in.
 *
 * `mkdir` in PowerShell is New-Item, which creates intermediate directories, so the same
 * shape of command works on both sides. The path differs because the home directory does.
 */
const MAKE_FOLDER: AgentStep = {
  title: "Make an empty folder for the project",
  body: "Your project does not exist yet — the prompt builds it. It needs somewhere empty to build into. This makes a folder and moves you inside it, which is where the agent has to be running.",
  command: {
    macos: "mkdir -p ~/Projects/my-app && cd ~/Projects/my-app",
    windows: 'mkdir "$HOME\\Projects\\my-app"; cd "$HOME\\Projects\\my-app"',
  },
  note: {
    macos: "Rename my-app to whatever your product is called. Avoid spaces.",
    windows:
      "Rename my-app to whatever your product is called. Avoid spaces. Run this in PowerShell.",
  },
};

const PASTE_PROMPT: AgentStep = {
  title: "Paste the prompt",
  body: "Open your plan, press Build this, and copy the prompt. Paste it in and send. The agent scaffolds the project with one command and then builds only what you agreed — including what you cut, so it does not quietly rebuild it.",
};

export const CODING_AGENTS = [
  {
    id: "claude-code",
    name: "Claude Code",
    vendor: "Anthropic",
    pitch:
      "Lives in your terminal and edits files directly. The most capable of the three at working through a long plan without losing the thread.",
    surface: "terminal",
    account:
      "A Claude Pro, Max, Team or Enterprise plan. The free claude.ai plan does not include Claude Code.",
    docs: "https://code.claude.com/docs/en/setup",
    steps: [
      {
        title: "Install it",
        body: "One line. It does not need Node — the installer brings everything with it.",
        command: {
          macos: "curl -fsSL https://claude.ai/install.sh | bash",
          windows: "irm https://claude.ai/install.ps1 | iex",
        },
        note: {
          macos: "Paste into Terminal. Open it with Cmd+Space, type Terminal, press Enter.",
          // The single most common Windows failure, and it looks like a broken command
          // rather than the wrong window. Worth spending three sentences on.
          windows:
            "This is a PowerShell command. Press the Start button, type PowerShell, press Enter. You are in the right place if the prompt starts with PS C:\\ — if there is no PS, you are in Command Prompt and this will not work.",
        },
      },
      {
        title: "Check it landed",
        body: "Close the terminal and open a new one first — a newly installed command is not on the old window's PATH.",
        command: "claude --version",
      },
      MAKE_FOLDER,
      {
        title: "Start it and sign in",
        body: "The first run opens your browser to log in. After that it remembers you.",
        command: "claude",
      },
      PASTE_PROMPT,
    ],
  },
  {
    id: "cursor",
    name: "Cursor",
    vendor: "Anysphere",
    pitch:
      "A code editor with an AI built into it. Nothing to install from a terminal, and you can see your files in a sidebar as they are written — the gentlest start if you have never used one.",
    surface: "app",
    account: "The free tier works. Pro unlocks more of the stronger models.",
    docs: "https://cursor.com/docs/get-started/installation",
    steps: [
      {
        title: "Download and install it",
        body: "An ordinary application — no terminal involved.",
        link: { label: "cursor.com/downloads", href: "https://cursor.com/downloads" },
        note: {
          macos: "Opens a .dmg. Drag Cursor into your Applications folder, then launch it.",
          windows: "Downloads a .exe. Run it and follow the installer, then launch Cursor.",
        },
      },
      {
        title: "Make an empty folder for the project",
        body: "Your project does not exist yet — the prompt builds it, and it needs somewhere empty to build into. You can do this in Finder or File Explorer: make a new folder wherever you keep your work, and give it your product's name.",
        note: {
          macos: "Avoid spaces in the name. Documents or a new Projects folder are both fine.",
          windows: "Avoid spaces in the name. Documents or a new Projects folder are both fine.",
        },
      },
      {
        title: "Open that folder in Cursor",
        body: "File → Open Folder, then pick the empty folder you just made. This is the step that tells Cursor where to write — skip it and it has nowhere to put your project.",
        shortcut: { macos: "Cmd + O", windows: "Ctrl + O" },
      },
      {
        title: "Open the Agent panel",
        body: "A chat panel opens down the right-hand side. Make sure it says Agent rather than Ask — Ask can only talk about code, Agent can write it.",
        shortcut: { macos: "Cmd + I", windows: "Ctrl + I" },
      },
      PASTE_PROMPT,
    ],
  },
  {
    id: "codex",
    name: "Codex CLI",
    vendor: "OpenAI",
    pitch:
      "OpenAI's terminal agent. Worth it if you already pay for ChatGPT — your existing plan covers it.",
    surface: "terminal",
    account:
      "A ChatGPT Plus, Pro, Business, Edu or Enterprise plan — or an OpenAI API key billed per use.",
    docs: "https://github.com/openai/codex",
    steps: [
      {
        title: "Install it",
        command: {
          macos: "curl -fsSL https://chatgpt.com/codex/install.sh | sh",
          windows:
            'powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"',
        },
        note: {
          macos:
            "Paste into Terminal. If you would rather use npm: npm install -g @openai/codex",
          windows:
            "Run this in PowerShell — the prompt starts with PS C:\\. If you would rather use npm: npm install -g @openai/codex",
        },
      },
      {
        title: "Check it landed",
        body: "Close the terminal and open a new one first — a newly installed command is not on the old window's PATH.",
        command: "codex --version",
      },
      MAKE_FOLDER,
      {
        title: "Start it and sign in",
        body: "Choose Sign in with ChatGPT when it asks. That links your existing plan; you do not need an API key.",
        command: "codex",
      },
      PASTE_PROMPT,
    ],
  },
] as const satisfies readonly CodingAgent[];

/**
 * The ids that exist, as a union rather than `string`.
 *
 * Derived from the array instead of declared on `CodingAgent`, so the two cannot drift.
 * It is what makes `AGENT_LOGOS` in agent-logos.tsx exhaustive: adding an agent here
 * without giving it a mark is a type error at the map, rather than a card that renders
 * with an empty square.
 */
export type AgentId = (typeof CODING_AGENTS)[number]["id"];
