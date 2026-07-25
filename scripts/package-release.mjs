import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const releaseDir = path.join(root, "release");

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      NPM_CONFIG_CACHE: process.env.NPM_CONFIG_CACHE
        ?? path.join(os.tmpdir(), "weconnect-claude-route-npm-cache"),
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed with exit code ${result.status ?? "unknown"}.`,
    );
  }
  return result.stdout.trim();
}

fs.rmSync(releaseDir, { recursive: true, force: true });
fs.mkdirSync(releaseDir, { recursive: true });
run("npm", ["run", "check"]);

const packed = JSON.parse(run("npm", [
  "pack",
  "--json",
  "--ignore-scripts",
  "--pack-destination",
  releaseDir,
]));
const generatedName = packed[0]?.filename;
if (!generatedName) throw new Error("npm pack did not report an output filename.");
const packedFiles = (packed[0]?.files ?? []).map((entry) => entry.path).sort();
const expectedFiles = [
  "LICENSE",
  "README.md",
  "THIRD_PARTY_NOTICES.md",
  "dist/index.mjs",
  "docs/claude-route-protocol-review.md",
  "package.json",
  "weconnect.route.json",
].sort();
if (JSON.stringify(packedFiles) !== JSON.stringify(expectedFiles)) {
  throw new Error(`Unexpected release files: ${packedFiles.join(", ")}.`);
}

const archiveName = `weconnect-claude-route-v${packageJson.version}.tar.gz`;
const archivePath = path.join(releaseDir, archiveName);
fs.renameSync(path.join(releaseDir, generatedName), archivePath);
const digest = createHash("sha256")
  .update(fs.readFileSync(archivePath))
  .digest("hex");
fs.writeFileSync(
  `${archivePath}.sha256`,
  `${digest}  ${archiveName}\n`,
  { mode: 0o644 },
);

const members = run("tar", ["-tzf", archivePath])
  .split(/\r?\n/)
  .filter(Boolean)
  .sort();
const expectedMembers = expectedFiles.map((file) => `package/${file}`).sort();
if (JSON.stringify(members) !== JSON.stringify(expectedMembers)) {
  throw new Error(`Unexpected archive members: ${members.join(", ")}.`);
}

console.log(JSON.stringify({ archive: archivePath, sha256: digest }, null, 2));
