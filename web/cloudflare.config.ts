import type { CloudflareConfig } from "cf/config";

export default {
  worker: {
    name: "finscope",
    compatibilityDate: "2026-11-27",
    assets: { notFoundHandling: "single-page-application" },
  },
} satisfies CloudflareConfig;
