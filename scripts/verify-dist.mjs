import { builtinModules } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const entrypoint = path.join(root, "dist/index.mjs");
const source = fs.readFileSync(entrypoint, "utf8");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const staticManifest = JSON.parse(
  fs.readFileSync(path.join(root, "weconnect.route.json"), "utf8"),
);

for (const value of [
  "@wechat2all/",
  "packages/claude-route",
  "/Users/will/",
]) {
  if (source.includes(value)) {
    throw new Error(`dist/index.mjs contains a host/monorepo reference: ${value}.`);
  }
}

const builtins = new Set([
  ...builtinModules,
  ...builtinModules.map((name) => `node:${name}`),
]);
const staticImports = source
  .split(/\r?\n/)
  .filter((line) => line.startsWith("import"))
  .flatMap((line) => {
    const from = /\bfrom\s*["']([^"']+)["']/.exec(line)?.[1];
    const sideEffect = /^import\s*["']([^"']+)["']/.exec(line)?.[1];
    return [from, sideEffect].filter(Boolean);
  });
const dynamicImports = [
  ...source.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g),
].map((match) => match[1]);
const imports = [...staticImports, ...dynamicImports];
const external = imports.filter((specifier) =>
  specifier
  && !builtins.has(specifier)
  && !specifier.startsWith(".")
  && !specifier.startsWith("file:")
);
if (external.length) {
  throw new Error(
    `dist/index.mjs contains non-self-contained import(s): ${[...new Set(external)].join(", ")}.`,
  );
}

const exports = await import(`${pathToFileURL(entrypoint).href}?verify=${Date.now()}`);
const routePackage = exports.routePackage ?? exports.default;
if (
  routePackage?.protocol !== "weconnect.route"
  || routePackage?.protocolVersion !== 1
  || routePackage?.manifest?.id !== "claude"
  || routePackage?.manifest?.packageName !== "@weconnect-community/claude-route"
) {
  throw new Error("dist/index.mjs does not export the expected Claude Route Protocol v1 package.");
}
if (routePackage.manifest.version !== packageJson.version) {
  throw new Error("package.json and executable route manifest versions differ.");
}
if (JSON.stringify(routePackage.manifest) !== JSON.stringify(staticManifest)) {
  throw new Error("weconnect.route.json differs from the executable route manifest.");
}

const validationStorage = path.join(root, ".verify-storage");
try {
  const instance = routePackage.create({
    profileId: "verify",
    env: {},
    storageDir: validationStorage,
    logger: { debug() {}, info() {}, warn() {}, error() {} },
  });
  if (instance.route.metadata?.builtIn === true) {
    throw new Error("Community Claude route still declares itself built-in.");
  }
  if (instance.route.metadata?.community !== true) {
    throw new Error("Community Claude route is missing community metadata.");
  }
  if (instance.config?.key !== "claude") {
    throw new Error("Claude route did not register its config extension.");
  }
  if (instance.setupCheck?.snapshot().status !== "idle") {
    throw new Error("routePackage.create() started setup work during validation.");
  }
  await instance.lifecycle?.stop?.();
} finally {
  fs.rmSync(validationStorage, { recursive: true, force: true });
}

console.log("Verified self-contained Claude Agent route artifact.");
