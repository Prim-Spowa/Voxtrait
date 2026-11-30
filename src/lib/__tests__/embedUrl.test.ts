import { describe, expect, it } from "vitest";
import { analyserUrlEmbed } from "../embedUrl";

// ST 13.4 — liste blanche YouTube / Vimeo (US 13.10).

const YT = "https://www.youtube.com/embed/abc123XYZ_0";

describe("analyserUrlEmbed (ST 13.4)", () => {
  it.each([
    ["https://www.youtube.com/watch?v=abc123XYZ_0", YT],
    ["https://youtube.com/watch?v=abc123XYZ_0&t=42s", YT],
    ["https://m.youtube.com/watch?v=abc123XYZ_0", YT],
    ["https://youtu.be/abc123XYZ_0", YT],
    ["https://youtu.be/abc123XYZ_0?si=partage", YT],
    ["https://www.youtube.com/embed/abc123XYZ_0", YT],
    ["https://www.youtube.com/shorts/abc123XYZ_0", YT],
    ["  https://youtu.be/abc123XYZ_0  ", YT],
    ["https://vimeo.com/1084537", "https://player.vimeo.com/video/1084537"],
    ["https://player.vimeo.com/video/1084537", "https://player.vimeo.com/video/1084537"],
  ])("accepte %s", (saisie, attendu) => {
    expect(analyserUrlEmbed(saisie)?.urlIntegration).toBe(attendu);
  });

  it.each([
    "https://www.youtube.com.evil.io/watch?v=abc123XYZ_0",
    "https://evil.io/?u=https://youtu.be/abc123XYZ_0",
    "https://notyoutube.com/watch?v=abc123XYZ_0",
    "https://www.youtube.com/watch",
    "https://www.youtube.com/watch?v=court",
    "https://www.youtube.com/watch?v=abc123XYZ_0<script>",
    "https://www.youtube.com/channel/UC123",
    "https://vimeo.com/user/123",
    "https://vimeo.com/abc",
    "javascript:alert(1)",
    "ftp://youtu.be/abc123XYZ_0",
    "https://user:pass@youtu.be/abc123XYZ_0",
    "https://www.dailymotion.com/video/x8abc",
    "pas une url",
    "",
  ])("refuse %s", (saisie) => {
    expect(analyserUrlEmbed(saisie)).toBeNull();
  });

  it("indique la plateforme", () => {
    expect(analyserUrlEmbed("https://youtu.be/abc123XYZ_0")?.plateforme).toBe("YOUTUBE");
    expect(analyserUrlEmbed("https://vimeo.com/1")?.plateforme).toBe("VIMEO");
  });
});
