#!/usr/bin/env node
// Voice-over estimating, consent, and synthesis.
// Cloud TTS (Alibaba Bailian) costs money. Local TTS is always free and always available as a fallback.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";

const PRICING = {
  model: "qwen-audio-3.1-tts-flash",
  region: "阿里云百炼 · 中国大陆",
  inputPerMillionCNY: 1.5,
  outputPerMillionCNY: 12,
  outputTokensPerSecond: 12.5,
  freeQuotaTokens: 1_000_000,
  freeQuotaDays: 90,
  checkedOn: "2026-12-28",
  source: "阿里云百炼模型价格文档；价格可能调整，以百炼控制台为准",
};
const DEFAULT_CLOUD_GENDER = "male";
const DEFAULT_CLOUD_VOICES = Object.freeze({
  female: process.env.CH_VIDEO_CLOUD_VOICE_FEMALE || "longanfengyue_v3.1",
  male: process.env.CH_VIDEO_CLOUD_VOICE_MALE || "xunanchuan_v3.1",
});
function normalizeGender(value) {
  const v = String(value ?? "").trim().toLowerCase();
  if (["female", "f", "女", "女声"].includes(v)) return "female";
  if (["male", "m", "男", "男声"].includes(v)) return "male";
  return null;
}
function defaultCloudVoice(gender = DEFAULT_CLOUD_GENDER) {
  return DEFAULT_CLOUD_VOICES[gender] || DEFAULT_CLOUD_VOICES[DEFAULT_CLOUD_GENDER];
}
function resolveCloudVoice(opts = {}) {
  const rawVoice = typeof opts.voice === "string" ? opts.voice.trim() : "";
  if (rawVoice) {
    const alias = normalizeGender(rawVoice);
    return alias ? defaultCloudVoice(alias) : rawVoice;
  }
  const rawGender = opts.gender === undefined ? "" : String(opts.gender).trim();
  if (rawGender) {
    const gender = normalizeGender(rawGender);
    if (!gender) throw new Error(`--gender 只能是 female 或 male（收到 ${opts.gender}）`);
    return defaultCloudVoice(gender);
  }
  if (process.env.CH_VIDEO_CLOUD_VOICE) return process.env.CH_VIDEO_CLOUD_VOICE;
  return defaultCloudVoice();
}
const DEFAULT_CLOUD_RATE = 1.06;
const DEFAULT_LOCAL_RATE = 210;
const CLOUD_TIME_RANGE = [20, 70];
const LOCAL_TIME_RANGE = [1, 6];

const HELP = `口播预估与合成（付费前先预估，用户确认后再调用云端）

  node kit/ch.mjs tts estimate <工程目录> [--script <文件>] [--rate 1.06] [--gender female|male] [--voice <云端音色>] [--json]
      读 script.txt，给出云端百炼 TTS 的预估费用、预计耗时，以及免费本地备用方案。
      默认输出给人看的文字；加 --json 输出 JSON。

  node kit/ch.mjs tts synthesize <工程目录> [--provider auto|cloud|local]
        [--approved] [--remember] [--gender female|male] [--voice <云端音色>] [--rate 1.06]
        [--script <文件>] [--out voice.wav] [--local-voice <音色>] [--local-rate 210]
        [--no-fallback]
      默认不合成人物配音：只在用户明确要求配音时运行本命令。云端默认音色：男声 --gender male = 许南川 xunanchuan_v3.1；女声 --gender female = 龙安风悦 longanfengyue_v3.1（用户指定才用）。
      不写 --gender 或 --voice 时默认男声许南川；--voice 可直接填音色 ID（也可写 female / male）。
      环境变量可覆盖：CH_VIDEO_CLOUD_VOICE_FEMALE、CH_VIDEO_CLOUD_VOICE_MALE、CH_VIDEO_CLOUD_VOICE（通用覆盖）。
      先生成原声，再用 ffmpeg 规整为 48kHz 立体声 pcm_s16le 的 voice.wav。
      --provider local  免费本地备用（macOS say；Linux 需 espeak-ng），随时可用，无需确认。
      --provider cloud  云端付费：必须已有用户授权（--approved 或已记住偏好），否则拒绝并返回预估。
      --provider auto   默认。有授权时走云端；云端失败回退本地；没有授权时只走本地，绝不扣费。
      --approved        用户已明确同意本次云端费用。不得在用户未确认时传入。
      --remember        与 --approved 同用；把“以后云端口播不用再问”写入全局偏好。
      --no-fallback     云端失败时不回退本地，直接报错。

  node kit/ch.mjs tts preferences      查看已记住的云端付费偏好
  node kit/ch.mjs tts forget           撤销“以后云端口播不用再问”，恢复每次先问

偏好文件：$CH_VIDEO_PREFERENCES，未设置时为 ~/.ch-video/preferences.json。
云端价格按输入 ¥1.5/百万 Token、输出 ¥12/百万 Token 估算；新用户有 100 万 Token / 90 天免费额度，实际扣费以百炼账单为准。`;

function fail(message, { code = "tts-error", extra = {}, exit = 1 } = {}) {
  const hint = code === "needs-consent"
    ? "先把 tts estimate 打印的预估费用、预计耗时和本地免费备用告诉用户，等用户确认后再加 --approved；用户说以后不用再问时加 --approved --remember；想用免费本地备用改 --provider local。"
    : "核对脚本、音色和网络/本机语音引擎；需要云端时确认 bl 已登录；也可以先用 --provider local 生成免费本地备用。";
  console.error("[tts] " + message + "\n" + hint);
  console.log(JSON.stringify({ ok: false, stage: "tts", code, error: message, hint, ...extra }, null, 2));
  process.exit(exit);
}

function parse(argv, strings = [], bools = []) {
  const out = { _: [] };
  const str = new Set(strings);
  const bool = new Set(bools);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { out._.push(a); continue; }
    let key = a.slice(2), val;
    const eq = key.indexOf("=");
    if (eq >= 0) { val = key.slice(eq + 1); key = key.slice(0, eq); }
    if (bool.has(key)) { out[key] = true; continue; }
    if (str.has(key)) {
      if (val === undefined) val = argv[++i];
      if (val === undefined) throw new Error(`--${key} 缺少取值`);
      out[key] = val;
      continue;
    }
    throw new Error(`未知选项 --${key}`);
  }
  return out;
}

function prefPath() {
  if (process.env.CH_VIDEO_PREFERENCES) return resolve(process.env.CH_VIDEO_PREFERENCES);
  const home = process.env.CH_VIDEO_HOME ? resolve(process.env.CH_VIDEO_HOME) : join(homedir(), ".ch-video");
  return join(home, "preferences.json");
}

function readPrefs() {
  try {
    const data = JSON.parse(readFileSync(prefPath(), "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch { return {}; }
}

function writePrefs(data) {
  const p = prefPath();
  mkdirSync(dirname(p), { recursive: true });
  const tmp = p + ".tmp";
  writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
  renameSync(tmp, p);
}

function autoApproved(prefs) { return prefs?.tts?.cloudAutoApprove === true; }

function countChars(text) { return [...text].filter(c => !/\s/.test(c)).length; }
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
function round(v, digits) { const k = 10 ** digits; return Math.round(v * k) / k; }
function yuan(v) { return v === 0 ? "¥0" : "¥" + v.toFixed(4); }

function cloudCost({ textChars, textLength, rate, durationSec }) {
  const inputTokens = Math.max(1, Math.ceil(textLength * 0.8));
  const outputTokens = Math.max(1, Math.ceil(durationSec * PRICING.outputTokensPerSecond));
  const inputCNY = inputTokens * PRICING.inputPerMillionCNY / 1e6;
  const outputCNY = outputTokens * PRICING.outputPerMillionCNY / 1e6;
  return {
    currency: "CNY",
    inputTokens,
    outputTokens,
    inputCNY: round(inputCNY, 6),
    outputCNY: round(outputCNY, 6),
    totalCNY: round(inputCNY + outputCNY, 4),
    perMinuteCNY: round(60 * PRICING.outputTokensPerSecond * PRICING.outputPerMillionCNY / 1e6, 4),
    perHourCNY: round(3600 * PRICING.outputTokensPerSecond * PRICING.outputPerMillionCNY / 1e6, 2),
    freeQuotaNote: `新用户 ${PRICING.freeQuotaTokens.toLocaleString("en-US")} Token / ${PRICING.freeQuotaDays} 天免费额度内可能实付 ¥0；超出后按上表计费。`,
  };
}

function listSayVoices() {
  const r = spawnSync("say", ["-v", "?"], { encoding: "utf8", timeout: 10000 });
  if (r.error || r.status !== 0) return [];
  const voices = [];
  for (const line of (r.stdout || "").split(/\r?\n/)) {
    const head = line.split("#")[0].trim();
    const m = head.match(/^(.*?)\s+([a-z]{2}_[A-Z]{2})\s*$/);
    if (!m) continue;
    const name = m[1].trim();
    const base = name.split(" (")[0].trim();
    voices.push({ name, base, locale: m[2] });
  }
  return voices;
}

function detectLocal({ voice } = {}) {
  if (process.platform === "darwin") {
    const r = spawnSync("say", ["-v", "?"], { encoding: "utf8", timeout: 10000 });
    if (r.error || r.status !== 0) return { available: false, engine: "say", reason: "本机没有可用的 say 命令" };
    const voices = listSayVoices();
    const zh = voices.filter(v => v.locale === "zh_CN");
    const pool = zh.length ? zh : voices.filter(v => v.locale.startsWith("zh"));
    const preferred = ["Reed", "Eddy", "Rocko", "Grandpa", "Tingting", "Sandy", "Shelley", "Flo", "Grandma"];
    const pickFrom = (list) => preferred.map(p => list.find(v => v.base === p)).find(Boolean) || list[0];
    if (voice) {
      const found = pool.find(v => v.base === voice || v.name === voice);
      if (!found) {
        return { available: false, engine: "say", reason: `找不到本机中文音色「${voice}」；可用：${[...new Set(pool.map(v => v.base))].join("、") || "无"}` };
      }
      return { available: true, engine: "say", voice: found.name, locale: found.locale, voices: [...new Set(pool.map(v => v.base))] };
    }
    const found = pickFrom(pool);
    if (!found) return { available: false, engine: "say", reason: "本机没有安装中文 say 音色" };
    return { available: true, engine: "say", voice: found.name, locale: found.locale, voices: [...new Set(pool.map(v => v.base))] };
  }
  if (process.platform === "linux") {
    const probe = spawnSync("espeak-ng", ["--version"], { encoding: "utf8", timeout: 8000 });
    if (probe.error || probe.status !== 0) return { available: false, engine: "espeak-ng", reason: "Linux 本地备用需要先安装 espeak-ng" };
    return { available: true, engine: "espeak-ng", voice: voice || "cmn", voices: ["cmn", "zh"] };
  }
  return { available: false, engine: "unsupported", reason: `当前系统 ${process.platform} 没有内置的本地 TTS 备用；请装 espeak-ng 或自录 voice.wav` };
}

function loadScript(args) {
  const proj = args._[0];
  if (!proj) throw new Error("缺少工程目录");
  const projAbs = resolve(proj);
  if (!existsSync(projAbs)) throw new Error(`工程目录不存在：${projAbs}`);
  const scriptArg = args.script || "script.txt";
  const scriptPath = isAbsolute(scriptArg) ? scriptArg : resolve(projAbs, scriptArg);
  if (!existsSync(scriptPath)) throw new Error(`找不到口播稿：${scriptPath}（先写到工程目录/script.txt）`);
  const text = readFileSync(scriptPath, "utf8");
  if (!text.trim()) throw new Error(`口播稿是空的：${scriptPath}`);
  return { projAbs, scriptPath, text };
}

function parseRate(v, fallback, name = "--rate") {
  if (v === undefined) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0.5 || n > 2) throw new Error(`${name} 必须在 0.5 到 2.0 之间`);
  return n;
}

function estimateFor({ projAbs, scriptPath, text }, opts = {}, prefs = readPrefs()) {
  const rate = parseRate(opts.rate, DEFAULT_CLOUD_RATE);
  const voice = resolveCloudVoice(opts);
  const chars = countChars(text);
  const durationSec = round(Math.max(0.8, chars / (4.6 * rate)), 1);
  const local = detectLocal({ voice: opts["local-voice"] });
  return {
    schemaVersion: 1,
    project: projAbs,
    script: scriptPath,
    textChars: chars,
    scriptLines: text.split(/\r?\n/).filter(l => l.trim()).length,
    cloud: {
      provider: "cloud",
      engine: "阿里云百炼 TTS",
      model: PRICING.model,
      voice,
      rate,
      durationSecEstimate: durationSec,
      cost: cloudCost({ textChars: chars, textLength: text.length, rate, durationSec }),
      time: {
        totalSecondsRange: CLOUD_TIME_RANGE,
        synthesisSecondsRange: [15, 60],
        note: `含合成、下载与 ffmpeg 规整；正常网络约 ${CLOUD_TIME_RANGE[0]}–${CLOUD_TIME_RANGE[1]} 秒，排队或网络慢时可能更久。`,
      },
      pricing: {
        inputPerMillionCNY: PRICING.inputPerMillionCNY,
        outputPerMillionCNY: PRICING.outputPerMillionCNY,
        outputTokensPerSecond: PRICING.outputTokensPerSecond,
        freeQuotaTokens: PRICING.freeQuotaTokens,
        freeQuotaDays: PRICING.freeQuotaDays,
        region: PRICING.region,
        checkedOn: PRICING.checkedOn,
        source: PRICING.source,
      },
    },
    local: local.available ? {
      provider: "local",
      available: true,
      engine: local.engine === "say" ? "macOS say（内置）" : local.engine,
      voice: local.voice,
      rateWpm: DEFAULT_LOCAL_RATE,
      costCNY: 0,
      timeSecondsRange: LOCAL_TIME_RANGE,
      note: "免费离线备用；音色与停顿不如云端自然，但能独立完成口播。",
    } : {
      provider: "local",
      available: false,
      engine: local.engine,
      reason: local.reason,
      costCNY: 0,
      note: "本机当前没有可用本地 TTS；可安装 espeak-ng（Linux）或自录 voice.wav，交付同样可用。",
    },
    consent: {
      preferencesFile: prefPath(),
      cloudAutoApprove: autoApproved(prefs),
      firstTimeConfirmationRequired: !autoApproved(prefs),
      note: "首次调用云端必须由用户明确确认本次费用；之后用户同意「不再问」才记住偏好。没有确认时 synthesize 默认只走本地免费备用，不会扣费。",
    },
  };
}

function humanEstimate(est) {
  const c = est.cloud.cost;
  const lines = [];
  lines.push("口播预估（先给用户看，确认后再调用云端付费）");
  lines.push(`  工程 ${est.project}`);
  lines.push(`  脚本 ${est.script} · ${est.textChars} 字 · 云端语速 ${est.cloud.rate}x · 云端音色 ${est.cloud.voice}`);
  lines.push("");
  lines.push("【云端付费方案】阿里云百炼 " + est.cloud.model);
  lines.push(`  预计音频 ${est.cloud.durationSecEstimate} 秒（按 4.6 字/秒估算，实际以合成为准）`);
  lines.push(`  预估费用 ${yuan(c.totalCNY)}（输入 ${c.inputTokens} Token ≈ ${yuan(c.inputCNY)} + 输出 ${c.outputTokens} Token ≈ ${yuan(c.outputCNY)}）`);
  lines.push(`  单价：输入 ¥${PRICING.inputPerMillionCNY}/百万 Token，输出 ¥${PRICING.outputPerMillionCNY}/百万 Token，输出 ${PRICING.outputTokensPerSecond} Token/秒`);
  lines.push(`  约合每分钟 ${yuan(c.perMinuteCNY)}，每小时 ${yuan(c.perHourCNY)}；${c.freeQuotaNote}`);
  lines.push(`  预计耗时 ${est.cloud.time.totalSecondsRange[0]}–${est.cloud.time.totalSecondsRange[1]} 秒（合成、下载、规整；网络/排队慢时更久）`);
  lines.push("");
  if (est.local.available) {
    lines.push("【本地免费备用】" + est.local.engine + " · 音色 " + est.local.voice);
    lines.push(`  费用 ¥0 · 预计耗时 ${est.local.timeSecondsRange[0]}–${est.local.timeSecondsRange[1]} 秒 · ${est.local.note}`);
  } else {
    lines.push("【本地免费备用】当前不可用：" + (est.local.reason || "未找到本地 TTS"));
  }
  lines.push("");
  lines.push("【授权状态】" + (est.consent.cloudAutoApprove
    ? `已记住：以后云端口播不再逐次询问（${est.consent.preferencesFile}）；要恢复询问运行 node kit/ch.mjs tts forget`
    : "尚未记住偏好：第一次必须让用户明确选择「云端付费」还是「本地免费备用」。"));
  lines.push("");
  lines.push("下一步（把上面的费用、时间和两种效果告诉用户并等回答）：");
  lines.push("  用户选云端 → node kit/ch.mjs tts synthesize <工程目录> --provider cloud --approved");
  lines.push("  用户说以后不用再问 → 同上再加 --remember");
  lines.push("  用户选本地/暂不付费 → node kit/ch.mjs tts synthesize <工程目录> --provider local");
  return lines.join("\n");
}

function run(cmd, args, { input, timeout = 180000 } = {}) {
  return spawnSync(cmd, args, { encoding: "utf8", input, timeout, maxBuffer: 16 * 1024 * 1024 });
}

function probeDuration(file) {
  const r = run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", file], { timeout: 15000 });
  const n = Number((r.stdout || "").trim());
  return Number.isFinite(n) ? n : null;
}

function normalizeVoice(rawPath, outPath, filter) {
  mkdirSync(dirname(outPath), { recursive: true });
  const tmp = outPath + ".tmp.wav";
  const r = run("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-i", rawPath, "-af", filter, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", tmp], { timeout: 60000 });
  if (r.error) throw new Error(`ffmpeg 无法运行：${r.error.message}`);
  if (r.status !== 0) {
    try { rmSync(tmp, { force: true }); } catch {}
    throw new Error(`ffmpeg 规整失败：${(r.stderr || "").trim().slice(0, 500) || "exit " + r.status}`);
  }
  renameSync(tmp, outPath);
  return probeDuration(outPath);
}

function synthesizeCloud({ scriptPath, voice, rate, outPath, rawPath }) {
  mkdirSync(dirname(outPath), { recursive: true });
  mkdirSync(dirname(rawPath), { recursive: true });
  try { rmSync(rawPath, { force: true }); } catch {}
  const r = run("bl", [
    "speech", "synthesize",
    "--model", PRICING.model,
    "--voice", voice,
    "--rate", String(rate),
    "--format", "wav",
    "--text-file", scriptPath,
    "--out", rawPath,
  ], { timeout: 180000 });
  if (r.error) {
    if (r.error.code === "ENOENT") throw new Error("找不到 bl（百炼 CLI）；请先安装并登录，或改用 --provider local");
    throw new Error(`bl 无法运行：${r.error.message}`);
  }
  if (r.status !== 0) {
    const msg = ((r.stderr || "") + "\n" + (r.stdout || "")).trim().split(/\r?\n/).slice(-4).join(" | ");
    throw new Error(`云端 TTS 失败（exit ${r.status}）：${msg.slice(0, 600) || "无输出"}`);
  }
  if (!existsSync(rawPath)) throw new Error(`云端 TTS 没有生成音频文件：${rawPath}`);
  const filter = `atempo=${clamp(rate, 0.5, 2)},adelay=550|550,apad=pad_dur=1.05`;
  const durationSec = normalizeVoice(rawPath, outPath, filter);
  return { rawPath, durationSec, filter };
}

function synthesizeLocal({ scriptPath, outPath, localVoice, localRate, rawDir }) {
  const local = detectLocal({ voice: localVoice });
  if (!local.available) throw new Error(local.reason || "本地 TTS 不可用");
  mkdirSync(dirname(outPath), { recursive: true });
  mkdirSync(rawDir, { recursive: true });
  const ext = local.engine === "say" ? ".aiff" : ".wav";
  const rawPath = join(rawDir, "voice-raw-local" + ext);
  try { rmSync(rawPath, { force: true }); } catch {}
  let r;
  if (local.engine === "say") {
    r = run("say", ["-v", local.voice, "-r", String(localRate), "-o", rawPath, "-f", scriptPath], { timeout: 120000 });
  } else {
    r = run("espeak-ng", ["-v", local.voice, "-s", String(localRate), "-f", scriptPath, "-w", rawPath], { timeout: 120000 });
  }
  if (r.error) throw new Error(`${local.engine} 无法运行：${r.error.message}`);
  if (r.status !== 0) throw new Error(`${local.engine} 合成失败（exit ${r.status}）：${((r.stderr || "") + " " + (r.stdout || "")).trim().slice(0, 500)}`);
  if (!existsSync(rawPath)) throw new Error(`${local.engine} 没有生成音频文件：${rawPath}`);
  const durationSec = normalizeVoice(rawPath, outPath, "adelay=550|550,apad=pad_dur=1.05");
  return { rawPath, durationSec, engine: local.engine, voice: local.voice };
}

function actualCostFromDuration(durationSec, textLength) {
  const inputTokens = Math.max(1, Math.ceil(textLength * 0.8));
  const outputTokens = Math.max(1, Math.ceil(Math.max(0, durationSec - 1.6) * PRICING.outputTokensPerSecond));
  const c = {
    inputTokens, outputTokens,
    inputCNY: inputTokens * PRICING.inputPerMillionCNY / 1e6,
    outputCNY: outputTokens * PRICING.outputPerMillionCNY / 1e6,
  };
  return { ...c, totalCNY: round(c.inputCNY + c.outputCNY, 4), note: "按成片音频时长反算，实际以百炼账单为准" };
}

function estimateCmd(argv) {
  let opts;
  try {
    opts = parse(argv, ["script", "voice", "gender", "rate", "local-voice"], ["json", "help"]);
    if (opts.help) { console.log(HELP); return; }
    const ctx = loadScript(opts);
    const est = estimateFor(ctx, opts);
    if (opts.json) console.log(JSON.stringify({ ok: true, ...est }, null, 2));
    else console.log(humanEstimate(est));
  } catch (e) { fail(e.message, { extra: { stage: "estimate", usage: "node kit/ch.mjs tts estimate <工程目录> [--json]" } }); }
}

function synthCmd(argv) {
  let opts;
  try {
    opts = parse(argv, ["provider", "voice", "gender", "rate", "script", "out", "local-voice", "local-rate", "raw"],
      ["approved", "remember", "no-fallback", "help"]);
  } catch (e) { fail(e.message); return; }
  if (opts.help) { console.log(HELP); return; }
  let provider = opts.provider || "auto";
  if (!["auto", "cloud", "local"].includes(provider)) fail(`--provider 只能是 auto、cloud 或 local（收到 ${provider}）`);
  if (opts.remember && !opts.approved) fail("--remember 只能和 --approved 一起用：必须本次先得到用户明确同意");
  if (opts.remember && provider === "local") fail("--remember 只用于记住云端付费授权，不能和 --provider local 一起用");

  let ctx, est, prefs;
  try {
    ctx = loadScript(opts);
    prefs = readPrefs();
    est = estimateFor(ctx, opts, prefs);
  } catch (e) { fail(e.message); return; }

  let rate;
  try { rate = parseRate(opts.rate, DEFAULT_CLOUD_RATE); } catch (e) { fail(e.message); return; }
  const cloudVoice = resolveCloudVoice(opts);
  const outPath = isAbsolute(opts.out || "") ? resolve(opts.out) : opts.out ? resolve(process.cwd(), opts.out) : join(ctx.projAbs, "voice.wav");
  const rawDir = join(ctx.projAbs, "out", "cache");
  const rawPath = opts.raw ? resolve(opts.raw) : join(rawDir, "voice-raw.wav");
  const saved = autoApproved(prefs);
  const hasConsent = saved || opts.approved === true;
  const localRate = Number(opts["local-rate"] || DEFAULT_LOCAL_RATE);
  if (!Number.isFinite(localRate) || localRate < 80 || localRate > 400) fail("--local-rate 必须在 80 到 400 之间（每分钟词数）");

  let useCloud, skippedCloud = null;
  if (provider === "local") useCloud = false;
  else if (provider === "cloud") useCloud = true;
  else { useCloud = hasConsent; if (!hasConsent) skippedCloud = "需要用户先确认云端费用；本次未授权，只走本地免费备用"; }

  if (useCloud && !hasConsent) {
    return fail("用户还没有确认云端口播费用（第一次必须明确确认）。本次没有调用云端、没有扣费。", {
      code: "needs-consent",
      exit: 2,
      extra: {
        estimate: { ...est },
        options: [
          "用户同意本次云端费用：重新运行并加 --provider cloud --approved",
          "用户说以后云端口播不用再问：加 --provider cloud --approved --remember",
          "用户选免费本地备用或暂不付费：加 --provider local",
        ],
      },
    });
  }

  let preferenceSaved = false;
  if (useCloud && opts.approved && opts.remember) {
    prefs.tts = {
      ...(prefs.tts || {}),
      cloudAutoApprove: true,
      approvedAt: new Date().toISOString(),
      provider: "阿里云百炼",
      model: PRICING.model,
      note: "用户明确同意以后云端口播不再逐次询问。运行 node kit/ch.mjs tts forget 可撤销。",
    };
    writePrefs(prefs);
    preferenceSaved = true;
  }

  let result;
  if (useCloud) {
    try {
      const cloud = synthesizeCloud({ scriptPath: ctx.scriptPath, voice: cloudVoice, rate, outPath, rawPath });
      const dur = cloud.durationSec;
      result = {
        ok: true,
        provider: "cloud",
        engine: "阿里云百炼 TTS",
        model: PRICING.model,
        voice: cloudVoice,
        rate,
        project: ctx.projAbs,
        script: ctx.scriptPath,
        raw: cloud.rawPath,
        out: outPath,
        durationSec: dur,
        cost: dur !== null ? actualCostFromDuration(dur, ctx.text.length) : est.cloud.cost,
        estimate: est.cloud,
        consent: { approvedNow: opts.approved === true, autoApproveRemembered: saved || preferenceSaved, preferenceSaved, preferencesFile: prefPath() },
        output: { path: outPath, format: "WAV", sampleRate: 48000, channels: 2, codec: "pcm_s16le" },
        note: "云端合成完成；确认 voice.wav 时长后再排画面和字幕；deliver --vo 会自动做口播 ducking。",
      };
    } catch (e) {
      if (opts["no-fallback"]) {
        fail(`云端 TTS 失败且已加 --no-fallback：${e.message}`, { code: "cloud-failed", extra: { estimate: est.cloud } });
        return;
      }
      try {
        const local = synthesizeLocal({ scriptPath: ctx.scriptPath, outPath, localVoice: opts["local-voice"], localRate, rawDir });
        result = {
          ok: true,
          provider: "local",
          engine: local.engine,
          voice: local.voice,
          fallback: true,
          fallbackFrom: "cloud",
          cloudError: e.message,
          project: ctx.projAbs,
          script: ctx.scriptPath,
          raw: local.rawPath,
          out: outPath,
          durationSec: local.durationSec,
          costCNY: 0,
          estimate: est.cloud,
          consent: { approvedNow: opts.approved === true, autoApproveRemembered: saved || preferenceSaved, preferenceSaved, preferencesFile: prefPath() },
          output: { path: outPath, format: "WAV", sampleRate: 48000, channels: 2, codec: "pcm_s16le" },
          note: "云端失败，已自动回退到免费本地备用；可用 --no-fallback 关闭回退。若云端因未登录或欠费失败，处理后重跑。",
        };
      } catch (e2) {
        fail(`云端与本地备用都失败：云端：${e.message}；本地：${e2.message}`, { code: "tts-failed" });
        return;
      }
    }
  } else {
    try {
      const local = synthesizeLocal({ scriptPath: ctx.scriptPath, outPath, localVoice: opts["local-voice"], localRate, rawDir });
      result = {
        ok: true,
        provider: "local",
        engine: local.engine,
        voice: local.voice,
        project: ctx.projAbs,
        script: ctx.scriptPath,
        raw: local.rawPath,
        out: outPath,
        durationSec: local.durationSec,
        costCNY: 0,
        estimate: est.cloud,
        consent: { approvedNow: opts.approved === true, autoApproveRemembered: saved, preferencesFile: prefPath() },
        output: { path: outPath, format: "WAV", sampleRate: 48000, channels: 2, codec: "pcm_s16le" },
        ...(skippedCloud ? { skippedCloud } : {}),
        note: skippedCloud
          ? "未获得云端付费确认，本次只用了免费本地备用，没有扣费。想要云端更自然的声音，请先运行 tts estimate 展示费用并征得用户同意，再加 --provider cloud --approved。"
          : "本地免费备用完成；音色与停顿不如云端自然，建议交付前试听 voice.wav。",
      };
    } catch (e) { fail(e.message, { code: "local-failed" }); return; }
  }
  console.log(JSON.stringify(result, null, 2));
}

function preferencesCmd() {
  const prefs = readPrefs();
  console.log(JSON.stringify({
    ok: true,
    preferencesFile: prefPath(),
    cloudAutoApprove: autoApproved(prefs),
    tts: prefs.tts || null,
    note: autoApproved(prefs)
      ? "已记住：云端口播不再逐次询问。运行 node kit/ch.mjs tts forget 可恢复每次先问。"
      : "未记住：每次云端口播都需要用户明确确认（--approved）。",
  }, null, 2));
}

function forgetCmd() {
  const prefs = readPrefs();
  if (prefs.tts) {
    delete prefs.tts.cloudAutoApprove;
    prefs.tts.revokedAt = new Date().toISOString();
    writePrefs(prefs);
  }
  console.log(JSON.stringify({ ok: true, cloudAutoApprove: false, preferencesFile: prefPath(), note: "已撤销“以后云端口播不用再问”；下次云端口播会重新要求用户确认。" }, null, 2));
}

const sub = process.argv[2];
if (!sub || ["-h", "--help", "help"].includes(sub)) { console.log(HELP); process.exit(0); }
if (sub === "estimate") estimateCmd(process.argv.slice(3));
else if (["synthesize", "synth", "say"].includes(sub)) synthCmd(process.argv.slice(3));
else if (sub === "preferences" || sub === "status") preferencesCmd();
else if (sub === "forget") forgetCmd();
else fail(`未知子命令：${sub}（可用 estimate、synthesize、preferences、forget）`);
