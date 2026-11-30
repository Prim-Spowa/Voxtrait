import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FfmpegProcessError,
  resolveFfmpegPath,
  resolveFfprobePath,
  runProcess,
} from "@/lib/media/ffmpegProcess";

// Ces tests n'exÃ©cutent jamais rÃ©ellement `ffmpeg`/`ffprobe` (absents de cet
// environnement de dÃ©veloppement, cf. notes de dev) : `runProcess` est
// gÃ©nÃ©rique, on le vÃ©rifie avec `node` lui-mÃªme comme "binaire" (toujours
// disponible dans l'environnement de test) en lui passant des scripts `-e`
// triviaux. Le branchement sur les vrais binaires (rÃ©solution du chemin,
// arguments FFmpeg) est couvert sÃ©parÃ©ment par `videoProbe`/`videoCompressor`/
// `doublageProcessor` (mockant `runFfmpeg`/`runFfprobe`) et par les tests
// d'intÃ©gration ST 9.3 (nÃ©cessitent un vrai FFmpeg).

const node = process.execPath;

describe("resolveFfmpegPath / resolveFfprobePath", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("retombe sur les noms de binaire par dÃ©faut hors configuration", () => {
    // Neutralise un Ã©ventuel `FFMPEG_PATH`/`FFPROBE_PATH` du `.env` local.
    vi.stubEnv("FFMPEG_PATH", "");
    vi.stubEnv("FFPROBE_PATH", "");
    expect(resolveFfmpegPath()).toBe("ffmpeg");
    expect(resolveFfprobePath()).toBe("ffprobe");
  });
});

describe("runProcess", () => {
  it("rÃ©sout stdout/stderr sur un code de sortie 0", async () => {
    const { stdout } = await runProcess(node, [
      "-e",
      "process.stdout.write('bonjour'); process.exit(0);",
    ]);
    expect(stdout).toBe("bonjour");
  });

  it("rejette avec FfmpegProcessError sur un code de sortie non nul", async () => {
    await expect(
      runProcess(node, ["-e", "process.stderr.write('boom'); process.exit(2);"])
    ).rejects.toMatchObject({ name: "FfmpegProcessError", exitCode: 2 });
  });

  it("rejette avec un message explicite si le binaire est introuvable (ENOENT)", async () => {
    await expect(runProcess("binaire-qui-nexiste-pas-xyz", [])).rejects.toThrow(
      FfmpegProcessError
    );
    await expect(runProcess("binaire-qui-nexiste-pas-xyz", [])).rejects.toThrow(/introuvable/);
  });

  it("appelle onStdoutLine pour chaque ligne complÃ¨te de stdout", async () => {
    const lines: string[] = [];
    await runProcess(
      node,
      ["-e", "process.stdout.write('a\\nb\\nc'); process.exit(0);"],
      { onStdoutLine: (line) => lines.push(line) }
    );
    // "c" n'est jamais suivi de "\n" mais doit tout de mÃªme Ãªtre livrÃ© Ã  la
    // clÃ´ture du process (dernier fragment, cf. `runProcess`).
    expect(lines).toEqual(["a", "b", "c"]);
  });

  it("tue le process et rejette aprÃ¨s le dÃ©lai imparti", async () => {
    await expect(
      runProcess(node, ["-e", "setTimeout(() => {}, 10000);"], { timeoutMs: 100 })
    ).rejects.toMatchObject({ name: "FfmpegProcessError" });
  }, 10000);
});
