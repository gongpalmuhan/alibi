import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");

const collectSourceFiles = (directory: string): string[] =>
  readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      return entry === "node_modules" || entry === "__tests__" ? [] : collectSourceFiles(path);
    }
    return /\.(ts|tsx)$/.test(entry) ? [path] : [];
  });

/** Source files under a directory; fails instead of passing vacuously when none are found. */
const sourceFiles = (directory: string): string[] => {
  const files = collectSourceFiles(directory);
  if (files.length === 0) {
    throw new Error(`No source files found under ${relative(repoRoot, directory)}; the check would pass vacuously.`);
  }
  return files;
};

const read = (path: string): string => readFileSync(path, "utf8");
const importsOf = (source: string): string[] =>
  [...source.matchAll(/^\s*(?:import|export)[^;]*?from\s+["']([^"']+)["']/gm)].map((match) => match[1]!);

describe("architecture boundaries", () => {
  it("keeps packages/shared free of server, database and model SDK dependencies", () => {
    for (const file of sourceFiles(join(repoRoot, "packages/shared/src"))) {
      for (const specifier of importsOf(read(file))) {
        expect(
          specifier === "zod" || specifier.startsWith("./"),
          `${relative(repoRoot, file)} imports ${specifier}`,
        ).toBe(true);
      }
    }
  });

  it("keeps server-only secrets and the generation key out of the web app", () => {
    const forbidden = /GENERATION_ACCESS_KEY|OPENAI_API_KEY|DATABASE_URL|DIRECT_URL|x-generation-key/i;
    for (const file of sourceFiles(join(repoRoot, "apps/web/src"))) {
      expect(forbidden.test(read(file)), relative(repoRoot, file)).toBe(false);
    }
  });

  it("never uses the direct (non-pooled) database URL in the API runtime", () => {
    for (const file of sourceFiles(join(repoRoot, "apps/api/src"))) {
      expect(/DIRECT_URL|DATABASE_URL_UNPOOLED/.test(read(file)), relative(repoRoot, file)).toBe(false);
    }
  });

  it("does not run migrations or seeds when the server starts", () => {
    const server = read(join(repoRoot, "apps/api/src/server.ts"));
    expect(server).not.toMatch(/migrate|seed|child_process|execSync/);
  });

  it("excludes local credentials from the Docker build context", () => {
    const ignored = read(join(repoRoot, ".dockerignore")).split("\n").map((line) => line.trim());
    for (const pattern of [".env", ".env.*", ".neon"]) {
      expect(ignored).toContain(pattern);
    }
  });
});
