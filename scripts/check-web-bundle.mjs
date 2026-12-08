// Fails when the built web bundle contains server-only secret names or connection strings.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const distDirectory = new URL("../apps/web/dist/", import.meta.url).pathname;
const forbidden = [
  /GENERATION_ACCESS_KEY/,
  /OPENAI_API_KEY/,
  /x-generation-key/i,
  /DATABASE_URL|DIRECT_URL/,
  /postgres(?:ql)?:\/\//i,
  /\bsk-[A-Za-z0-9_-]{20,}/,
];

const filesIn = (directory) =>
  readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });

let files;
try {
  files = filesIn(distDirectory);
} catch {
  console.error("apps/web/dist is missing. Run the web build first.");
  process.exit(1);
}

if (!files.some((file) => file.endsWith(".js"))) {
  // An empty or partial build would otherwise pass vacuously.
  console.error("apps/web/dist has no JavaScript files. Run the web build first.");
  process.exit(1);
}

const violations = files.flatMap((file) => {
  const content = readFileSync(file, "utf8");
  return forbidden.filter((pattern) => pattern.test(content)).map((pattern) => `${file}: ${pattern}`);
});

if (violations.length > 0) {
  console.error(`Server-only values found in the web bundle:\n${violations.join("\n")}`);
  process.exit(1);
}
console.info(`Web bundle check passed (${files.length} files).`);
