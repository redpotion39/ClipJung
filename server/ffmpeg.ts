import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { getStorageRoot } from "./db.js";

const execFileAsync = promisify(execFile);

export function resolveBinary(envKey: "FFMPEG_PATH" | "FFPROBE_PATH", fallbackName: string): string {
  const configured = process.env[envKey]?.trim();
  return configured || fallbackName;
}

/**
 * Live-tested T5 fix: clamp pure digital `-inf dB` silence to -90 dB
 * so silence-splitting passes do not silently drop digital-silence frames.
 */
export function clampSilenceDb(db: number): number {
  if (!Number.isFinite(db)) return -90;
  return Math.max(-90, db);
}

export interface MediaProbeResult {
  durationSec: number;
  width: number;
  height: number;
}

export async function probeMedia(filePath: string): Promise<MediaProbeResult> {
  const ffprobe = resolveBinary("FFPROBE_PATH", "ffprobe");
  const { stdout } = await execFileAsync(
    ffprobe,
    ["-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", filePath],
    { windowsHide: true, timeout: 15_000, maxBuffer: 2 * 1024 * 1024 },
  );
  const parsed = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: Array<{ codec_type?: string; width?: number; height?: number }>;
  };
  const vStream = parsed.streams?.find((s) => s.codec_type === "video");
  const durationSec = Number(parsed.format?.duration ?? 0);
  return {
    durationSec: Number.isFinite(durationSec) ? Number(durationSec.toFixed(2)) : 0,
    width: vStream?.width ?? 0,
    height: vStream?.height ?? 0,
  };
}

export function buildThaiAssContent(opts: { headline: string; subtitle: string; fontName: string }): string {
  const safeFont = opts.fontName.replace(/[\r\n,]/g, "").trim() || "Kanit ExtraBold";
  const cleanHead = opts.headline.replace(/\*\*/g, "").replace(/[\r\n]/g, " ").trim().slice(0, 80);
  const cleanSub = opts.subtitle.replace(/[\r\n]/g, " ").trim().slice(0, 100);

  return [
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1080",
    "PlayResY: 1920",
    "WrapStyle: 0",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Head,${safeFont},68,&H00FFFFFF,&H000000FF,&H00121212,&H80000000,0,0,0,0,100,100,0,0,1,6,2,8,60,60,180,1`,
    `Style: Sub,${safeFont},54,&H0000E6FF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,5,1,2,60,60,260,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    `Dialogue: 0,0:00:00.00,0:00:02.00,Head,,0,0,0,,${cleanHead}`,
    `Dialogue: 0,0:00:00.10,0:00:02.00,Sub,,0,0,0,,${cleanSub || "ClipJung Studio 1080x1920"}`,
  ].join("\n");
}

export interface RenderClipOptions {
  clipId: string;
  headline: string;
  subtitlePreview: string;
  subtitleFont: string;
  bright: number;
  contrast: number;
  sat: number;
  inputVideoPath?: string;
}

export interface RenderClipOutput {
  outputPath: string;
  durationSec: number;
  width: number;
  height: number;
  fileSizeBytes: number;
}

export async function renderVerticalClip(opts: RenderClipOptions): Promise<RenderClipOutput> {
  const ffmpeg = resolveBinary("FFMPEG_PATH", "ffmpeg");
  const storageRoot = getStorageRoot();
  const rendersDir = path.join(storageRoot, "renders");
  const workDir = path.join(storageRoot, "tmp", opts.clipId);
  fs.mkdirSync(rendersDir, { recursive: true });
  fs.mkdirSync(workDir, { recursive: true });

  const assPath = path.join(workDir, "sub.ass");
  const outPath = path.join(rendersDir, `${opts.clipId}.mp4`);
  fs.writeFileSync(
    assPath,
    buildThaiAssContent({
      headline: opts.headline,
      subtitle: opts.subtitlePreview,
      fontName: opts.subtitleFont,
    }),
    "utf8",
  );

  const brightVal = Math.max(-0.5, Math.min(0.5, opts.bright / 100));
  const contrastVal = Math.max(0.4, Math.min(2.0, 1 + opts.contrast / 100));
  const satVal = Math.max(0, Math.min(2.5, 1 + opts.sat / 100));
  const eqFilter = `eq=brightness=${brightVal.toFixed(2)}:contrast=${contrastVal.toFixed(2)}:saturation=${satVal.toFixed(2)}`;

  const hasInputFile = Boolean(opts.inputVideoPath && fs.existsSync(opts.inputVideoPath));
  const args = hasInputFile && opts.inputVideoPath
    ? [
        "-y",
        "-i",
        opts.inputVideoPath,
        "-t",
        "2",
        "-vf",
        `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,${eqFilter},ass=sub.ass`,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-movflags",
        "+faststart",
        outPath,
      ]
    : [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "color=c=0x13161F:s=1080x1920:d=2:r=30",
        "-f",
        "lavfi",
        "-i",
        "anullsrc=r=44100:cl=stereo",
        "-t",
        "2",
        "-vf",
        `${eqFilter},ass=sub.ass`,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-shortest",
        "-movflags",
        "+faststart",
        outPath,
      ];

  try {
    await execFileAsync(ffmpeg, args, {
      cwd: workDir,
      windowsHide: true,
      timeout: 30_000,
      maxBuffer: 4 * 1024 * 1024,
    });
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }

  const stat = fs.statSync(outPath);
  const probed = await probeMedia(outPath);
  return {
    outputPath: outPath,
    durationSec: Math.max(1, Math.round(probed.durationSec || 2)),
    width: probed.width || 1080,
    height: probed.height || 1920,
    fileSizeBytes: stat.size,
  };
}
