import preact from "@preact/preset-vite";
import { defineConfig } from "wxt";

// `pnpm dev:chrome` sets this. It builds into the folder your own Chrome already loads, so the
// extension keeps its ID and your pet, instead of opening a fresh browser profile. Once Pixiu is
// reloaded there by hand, Chrome runs this development build, which reloads it on every change.
// The config runs in Node, but the project's types are for the browser only.
declare const process: { env: Record<string, string | undefined> };
const ownChrome = process.env.PIXIU_OWN_CHROME === "1";

export default defineConfig({
  srcDir: "src",
  ...(ownChrome && {
    outDirTemplate: "{{browser}}-mv{{manifestVersion}}",
    webExt: { disabled: true },
  }),
  manifest: {
    name: "Pixiu",
    description: "Your Claude plan usage as a virtual pet.",
    permissions: ["storage", "alarms"],
    host_permissions: ["https://claude.ai/*"],
    action: { default_title: "Pixiu" },
    // The on-page overlay is this extension's own page, shown in a frame on claude.ai.
    web_accessible_resources: [{ resources: ["overlay.html"], matches: ["https://claude.ai/*"] }],
  },
  hooks: {
    // The debug and artboards pages are development tools. They are built in every mode but
    // production, so `pnpm build` and `pnpm zip` leave them out.
    "entrypoints:found": (wxt, infos) => {
      if (wxt.config.mode !== "production") return;
      const tools = new Set(["debug", "artboards"]);
      for (let index = infos.length - 1; index >= 0; index--) {
        if (tools.has(infos[index]?.name ?? "")) infos.splice(index, 1);
      }
    },
  },
  vite: () => ({ plugins: [preact()] }),
});
