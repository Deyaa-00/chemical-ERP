// يجعل Node يفهم المسارات المختصرة "@/..." خارج Next.js (للاختبارات والتقييم فقط)
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const base = path.join(root, specifier.slice(2));
      const file = ["", ".js", ".ts"].map((ext) => base + ext).find((f) => path.extname(f) && existsSync(f));
      if (file) return nextResolve(pathToFileURL(file).href, context);
    }
    return nextResolve(specifier, context);
  },
});
