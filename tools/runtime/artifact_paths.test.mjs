import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { archiveArtifactPath, projectArtifactPath, projectRoot } from "./artifact_paths.cjs";

test("the archive default is identical from the repo and the web workspace", () => {
  const expected = path.join(projectRoot, ".checkpoints/local-archive/mobile/cold-start");
  assert.equal(archiveArtifactPath("mobile/cold-start"), expected);
  const script = `
    import { archiveArtifactPath } from ${JSON.stringify(new URL("./artifact_paths.cjs", import.meta.url).href)};
    process.stdout.write(archiveArtifactPath("mobile/cold-start"));
  `;
  const actual = execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: path.join(projectRoot, "apps/web"),
    encoding: "utf8",
  });
  assert.equal(actual, expected);
});

test("output overrides must resolve inside the checkout", (t) => {
  const scratch = projectArtifactPath(".checkpoints");
  mkdirSync(scratch, { recursive: true });
  const fixture = mkdtempSync(path.join(scratch, "artifact-path-test-"));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));

  const inside = path.join(fixture, "new", "result.json");
  assert.equal(archiveArtifactPath("unused", inside), inside);
  assert.throws(() => projectArtifactPath("../escaped"), /must be inside/);
  assert.throws(() => archiveArtifactPath("unused", path.join(projectRoot, "../escaped")), /must be inside/);

  const link = path.join(fixture, "outside");
  symlinkSync(path.dirname(projectRoot), link, "dir");
  assert.throws(() => archiveArtifactPath("unused", path.join(link, "new", "result.json")), /must be inside/);
});
