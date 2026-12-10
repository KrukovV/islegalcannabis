import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { evaluateProdLiveReport, runLiveProbe } from "./prod_live_quality_gate.mjs";
import { isCountriesPayload, isUsStatesPayload } from "./public-map-live-observation.mjs";

const ROOT = process.cwd();

function makePngLikeFile(dir, name, bytes = 12000) {
  const filePath = path.join(dir, name);
  const header = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const body = Buffer.alloc(Math.max(0, bytes - header.length), 1);
  fs.writeFileSync(filePath, Buffer.concat([header, body]));
  return filePath;
}

function baseline(overrides = {}) {
  return {
    required_methods: ["method2_api_cookie_seed"],
    required_title: "Is cannabis legal?",
    require_no_access_block: true,
    require_new_map_root: true,
    require_map_surface: true,
    require_map_ready: true,
    require_canvas: true,
    min_screenshot_bytes: 10000,
    max_elapsed_ms: 90000,
    max_map_ready_ms: 60000,
    method_overrides: {
      method2_api_cookie_seed: {
        seed_status_min: 200,
        seed_status_max: 399
      }
    },
    ...overrides
  };
}

function goodResult(method, screenshot, overrides = {}) {
  return {
    method,
    ok: true,
    title: "Is cannabis legal?",
    has_access_block: false,
    has_new_map_root: true,
    has_map_surface: true,
    has_map_ready: true,
    has_canvas: true,
    screenshot,
    elapsed_ms: 8000,
    metrics: {
      elapsed_ms: 8000,
      root_ms: 2000,
      map_surface_ms: 2400,
      map_ready_ms: 4200,
      canvas_ms: 2600,
      screenshot_bytes: 12000
    },
    ...overrides
  };
}

function goodCookieSeedResult(screenshot, overrides = {}) {
  return goodResult("method2_api_cookie_seed", screenshot, {
    seed_status: 200,
    cookie_seeded: true,
    cookie_detected: true,
    cookie_name: "__vercel_bypass",
    cookie_count: 1,
    seed_cookie_observed: true,
    ...overrides
  });
}

test("prod live gate accepts the official cookie seed flow with screenshot and timings", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ilc-prod-live-gate-ok-"));
  const method2Shot = makePngLikeFile(tmp, "method2.png");
  const report = {
    missing_secret: false,
    results: [goodCookieSeedResult(method2Shot)]
  };

  const evaluation = await evaluateProdLiveReport({ report, baseline: baseline(), root: ROOT });

  assert.equal(evaluation.ok, true);
  assert.equal(evaluation.failures.length, 0);
  assert.equal(evaluation.methods.length, 1);
  assert.equal(evaluation.methods.every((method) => method.screenshot_exists), true);
});

test("production baseline requires the canonical public map after the legacy redirect", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ilc-prod-live-gate-public-map-"));
  const shot = makePngLikeFile(tmp, "public-map.png");
  const productionBaseline = JSON.parse(fs.readFileSync(path.join(ROOT, "data/baselines/prod_live_quality_baseline.json"), "utf8"));
  const canonical = goodCookieSeedResult(shot, {
    title: "Cannabis Legality Map — Laws by Country and U.S. State",
    url: "https://www.islegal.info/"
  });
  const check = (result) => evaluateProdLiveReport({ report: { results: [result] }, baseline: productionBaseline, root: ROOT });

  assert.equal((await check(canonical)).ok, true);
  assert.ok((await check({ ...canonical, url: productionBaseline.target_url })).failures.some((reason) => reason.endsWith(":FINAL_URL_MISMATCH")));
  assert.ok((await check({ ...canonical, has_map_ready: false })).failures.some((reason) => reason.endsWith(":NO_MAP_READY")));
});

test("production payload measurement recognizes both immutable GEO assets and legacy adapters", () => {
  const base = "https://www.islegal.info";
  assert.equal(isCountriesPayload(`${base}/static/truth-map/countries.6e4d50dee3bd.json.br`), true);
  assert.equal(isCountriesPayload(`${base}/static/countries/countries.123.json.gz`), true);
  assert.equal(isCountriesPayload(`${base}/static/truth-map/us-states.4cf36c32fa29.json.br`), false);
  assert.equal(isCountriesPayload(`${base}/static/truth-map/countries.latest.json.br`), false);
  assert.equal(isUsStatesPayload(`${base}/static/truth-map/us-states.4cf36c32fa29.json.br`), true);
  assert.equal(isUsStatesPayload(`${base}/api/new-map/us-states`), true);
});

test("the mandatory tail reports a failed gate once and still runs both post-checks", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ilc-prod-tail-failure-"));
  const fakeTools = path.join(tmp, "tools");
  fs.mkdirSync(fakeTools);
  for (const name of ["post_checks.sh", "hub_stage_report"]) {
    fs.writeFileSync(path.join(fakeTools, name), "#!/usr/bin/env bash\nexit 0\n", { mode: 0o700 });
  }
  const passCycle = fs.readFileSync(path.join(ROOT, "tools/pass_cycle.sh"), "utf8");
  const tail = passCycle.match(/^run_mandatory_tail\(\) \{\n[\s\S]+?^\}/m)?.[0];
  assert.ok(tail);

  const fixture = `
set -E
ROOT="$1"
NODE_BIN=stub_node
CI_WRITE_ROOT=0
PROD_GATES_REQUIRED=1
RUN_ID=test
STDOUT_FILE="$ROOT/stdout"
RUN_REPORT_FILE="$ROOT/run"
REPORTS_FINAL="$ROOT/final"
PROD_LIVE_GATE_LOG="$ROOT/live"
PROD_PAYLOAD_GATE_LOG="$ROOT/payload"
PROD_JS_CITY_GATE_LOG="$ROOT/js-city"
PROD_FIRST_CLICK_GATE_LOG="$ROOT/click"
PROD_GPS_GATE_LOG="$ROOT/gps"
append_ci_line() { printf '%s\\n' "$1" >> "$REPORTS_FINAL"; }
stub_node() {
  printf '%s\\n' "\${1##*/}" >> "$ROOT/calls"
  if [ "\${1##*/}" = prod_new_map_payload_gate.mjs ]; then
    printf 'PROD_PAYLOAD_OK=0 reason=FIXTURE\\n'
    return 9
  fi
}
trap 'printf "%s\\n" "$BASH_COMMAND" >> "$ROOT/errors"' ERR
${tail}
run_mandatory_tail
`;
  const run = spawnSync("bash", ["-c", fixture, "prod-tail-test", tmp], { encoding: "utf8", timeout: 5000 });
  assert.equal(run.status, 9, run.stderr);
  assert.equal(fs.readFileSync(path.join(tmp, "calls"), "utf8").trim().split("\n").length, 5);
  const report = fs.readFileSync(path.join(tmp, "final"), "utf8");
  assert.match(report, /PROD_PAYLOAD_OK=0 reason=FIXTURE/);
  assert.match(report, /POST_CHECKS_OK=1/);
  assert.match(report, /HUB_STAGE_REPORT_OK=1/);
  assert.doesNotMatch(fs.readFileSync(path.join(tmp, "errors"), "utf8"), /payload_output=|return 9/);
});

test("prod live gate fails on Vercel access block and missing map readiness", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ilc-prod-live-gate-block-"));
  const method2Shot = makePngLikeFile(tmp, "method2.png");
  const report = {
    missing_secret: false,
    results: [
      goodCookieSeedResult(method2Shot, {
        ok: false,
        title: "Vercel Security Checkpoint",
        has_access_block: true,
        has_map_ready: false,
        metrics: {
          elapsed_ms: 8000,
          root_ms: null,
          map_surface_ms: null,
          map_ready_ms: null,
          canvas_ms: null,
          screenshot_bytes: 12000
        }
      })
    ]
  };

  const evaluation = await evaluateProdLiveReport({ report, baseline: baseline(), root: ROOT });

  assert.equal(evaluation.ok, false);
  assert.match(evaluation.failures.join("\n"), /method2_api_cookie_seed:ACCESS_BLOCK/);
  assert.match(evaluation.failures.join("\n"), /method2_api_cookie_seed:NO_MAP_READY/);
});

test("prod live gate fails on degraded timing and undersized screenshot", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ilc-prod-live-gate-degraded-"));
  const method2Shot = makePngLikeFile(tmp, "method2.png", 512);
  const report = {
    missing_secret: false,
    results: [
      goodCookieSeedResult(method2Shot, {
        metrics: {
          elapsed_ms: 95000,
          root_ms: 2000,
          map_surface_ms: 2400,
          map_ready_ms: 65000,
          canvas_ms: 2600,
          screenshot_bytes: 512
        }
      })
    ]
  };

  const evaluation = await evaluateProdLiveReport({ report, baseline: baseline(), root: ROOT });

  assert.equal(evaluation.ok, false);
  assert.match(evaluation.failures.join("\n"), /SCREENSHOT_TOO_SMALL/);
  assert.match(evaluation.failures.join("\n"), /ELAPSED_MS_DEGRADED/);
  assert.match(evaluation.failures.join("\n"), /MAP_READY_MS_DEGRADED/);
});

test("prod live gate treats missing bypass cookie as diagnostic only", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ilc-prod-live-gate-cookie-diagnostic-"));
  const method2Shot = makePngLikeFile(tmp, "method2.png");
  const report = {
    missing_secret: false,
    results: [
      goodCookieSeedResult(method2Shot, {
        cookie_detected: false,
        cookie_name: "",
        cookie_count: 0,
        seed_cookie_observed: false
      })
    ]
  };

  const evaluation = await evaluateProdLiveReport({ report, baseline: baseline(), root: ROOT });

  assert.equal(evaluation.ok, true);
  assert.doesNotMatch(evaluation.failures.join("\n"), /method2_api_cookie_seed:BYPASS_COOKIE_PRESENT/);
  assert.equal(evaluation.methods.find((method) => method.method === "method2_api_cookie_seed")?.bypass_cookie_present, false);
});

test("prod live probe timeout is bounded even when the probe ignores shutdown", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ilc-prod-live-timeout-"));
  const script = path.join(tmp, "hang.mjs");
  fs.writeFileSync(
    script,
    "setInterval(() => {}, 1000);\nprocess.on('SIGTERM', () => {});\n",
    "utf8"
  );

  const previousScript = process.env.PROD_LIVE_PROBE_SCRIPT;
  const previousSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  const previousTimeout = process.env.PROD_LIVE_GATE_TIMEOUT_MS;
  const previousKillAfter = process.env.PROD_LIVE_GATE_KILL_AFTER_MS;
  process.env.PROD_LIVE_PROBE_SCRIPT = script;
  process.env.VERCEL_AUTOMATION_BYPASS_SECRET = "test-secret";
  process.env.PROD_LIVE_GATE_TIMEOUT_MS = "100";
  process.env.PROD_LIVE_GATE_KILL_AFTER_MS = "50";
  try {
    const started = Date.now();
    const result = await runLiveProbe(tmp);
    assert.equal(result.rc, 124);
    assert.equal(result.reason, "TIMEOUT");
    assert.ok(Date.now() - started < 2000);
  } finally {
    if (previousScript === undefined) delete process.env.PROD_LIVE_PROBE_SCRIPT;
    else process.env.PROD_LIVE_PROBE_SCRIPT = previousScript;
    if (previousSecret === undefined) delete process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    else process.env.VERCEL_AUTOMATION_BYPASS_SECRET = previousSecret;
    if (previousTimeout === undefined) delete process.env.PROD_LIVE_GATE_TIMEOUT_MS;
    else process.env.PROD_LIVE_GATE_TIMEOUT_MS = previousTimeout;
    if (previousKillAfter === undefined) delete process.env.PROD_LIVE_GATE_KILL_AFTER_MS;
    else process.env.PROD_LIVE_GATE_KILL_AFTER_MS = previousKillAfter;
  }
});
