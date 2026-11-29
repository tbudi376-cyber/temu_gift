import { describe, expect, it } from "vitest";
import {
  ALLOWED_EMBED_HOSTS,
  validateAndNormalizeEmbedUrl,
} from "@/lib/embed";

describe("ALLOWED_EMBED_HOSTS", () => {
  it("memuat tepat 5 host resmi sesuai ARCHITECTURE.md §9", () => {
    expect(ALLOWED_EMBED_HOSTS).toEqual([
      "open.spotify.com",
      "youtube.com",
      "www.youtube.com",
      "youtu.be",
      "music.youtube.com",
    ]);
  });
});

describe("validateAndNormalizeEmbedUrl — Spotify", () => {
  const TRACK_ID = "4cOdK2wGLETKBW3PvgPWqT";
  const ALBUM_ID = "1DFixLWuPkv3KT3TnV35m3";
  const PLAYLIST_ID = "37i9dQZF1DXcBWIGoYBM5M";

  it("mengonversi URL Spotify track, album, dan playlist ke URL embed resmi", () => {
    expect(
      validateAndNormalizeEmbedUrl(`https://open.spotify.com/track/${TRACK_ID}`),
    ).toEqual({
      ok: true,
      provider: "spotify",
      embedUrl: `https://open.spotify.com/embed/track/${TRACK_ID}?utm_source=generator`,
    });

    expect(
      validateAndNormalizeEmbedUrl(
        `https://open.spotify.com/album/${ALBUM_ID}?si=abc123`,
      ),
    ).toEqual({
      ok: true,
      provider: "spotify",
      embedUrl: `https://open.spotify.com/embed/album/${ALBUM_ID}?utm_source=generator`,
    });

    expect(
      validateAndNormalizeEmbedUrl(
        `https://open.spotify.com/playlist/${PLAYLIST_ID}/?si=xyz789`,
      ),
    ).toEqual({
      ok: true,
      provider: "spotify",
      embedUrl: `https://open.spotify.com/embed/playlist/${PLAYLIST_ID}?utm_source=generator`,
    });
  });

  it("mendukung prefiks /intl-<lang>/, /embed/, spasi pinggir, dan huruf besar host", () => {
    expect(
      validateAndNormalizeEmbedUrl(
        `https://open.spotify.com/intl-id/track/${TRACK_ID}?si=shared`,
      ),
    ).toEqual({
      ok: true,
      provider: "spotify",
      embedUrl: `https://open.spotify.com/embed/track/${TRACK_ID}?utm_source=generator`,
    });

    expect(
      validateAndNormalizeEmbedUrl(
        `  HTTPS://Open.Spotify.Com/embed/track/${TRACK_ID}?utm_source=generator  `,
      ),
    ).toEqual({
      ok: true,
      provider: "spotify",
      embedUrl: `https://open.spotify.com/embed/track/${TRACK_ID}?utm_source=generator`,
    });
  });
});

describe("validateAndNormalizeEmbedUrl — YouTube", () => {
  const VIDEO_ID = "dQw4w9WgXcQ";
  const ALT_VIDEO_ID = "aB1_cD2-eF3";

  it("mengonversi seluruh varian YouTube yang diizinkan ke youtube-nocookie", () => {
    const expected = {
      ok: true as const,
      provider: "youtube" as const,
      embedUrl: `https://www.youtube-nocookie.com/embed/${VIDEO_ID}`,
    };

    expect(
      validateAndNormalizeEmbedUrl(`https://youtube.com/watch?v=${VIDEO_ID}`),
    ).toEqual(expected);
    expect(
      validateAndNormalizeEmbedUrl(
        `https://www.youtube.com/watch?v=${VIDEO_ID}&t=30`,
      ),
    ).toEqual(expected);
    expect(
      validateAndNormalizeEmbedUrl(
        `https://youtu.be/${VIDEO_ID}?si=share123`,
      ),
    ).toEqual(expected);
    expect(
      validateAndNormalizeEmbedUrl(
        `https://music.youtube.com/watch?v=${VIDEO_ID}&list=RDAMVM`,
      ),
    ).toEqual(expected);
    expect(
      validateAndNormalizeEmbedUrl(
        `https://www.youtube.com/embed/${VIDEO_ID}?autoplay=1`,
      ),
    ).toEqual(expected);
    expect(
      validateAndNormalizeEmbedUrl(
        `https://www.youtube.com/shorts/${VIDEO_ID}`,
      ),
    ).toEqual(expected);
    expect(
      validateAndNormalizeEmbedUrl(
        `https://www.youtube.com/live/${VIDEO_ID}?feature=share`,
      ),
    ).toEqual(expected);
  });

  it("mengekstrak parameter v yang bukan query pertama dan menerima karakter - dan _", () => {
    expect(
      validateAndNormalizeEmbedUrl(
        `https://www.youtube.com/watch?feature=share&v=${ALT_VIDEO_ID}&t=12`,
      ),
    ).toEqual({
      ok: true,
      provider: "youtube",
      embedUrl: `https://www.youtube-nocookie.com/embed/${ALT_VIDEO_ID}`,
    });
  });
});

describe("validateAndNormalizeEmbedUrl — Penolakan Keamanan & Format", () => {
  it("menolak URL kosong atau hanya spasi", () => {
    for (const bad of ["", "   ", "\t\n"]) {
      const res = validateAndNormalizeEmbedUrl(bad);
      expect(res.ok).toBe(false);
    }
  });

  it("menolak http:, javascript:, data:, dan protocol-relative //", () => {
    const badSchemes = [
      "http://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
      "http://youtu.be/dQw4w9WgXcQ",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "//open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
      "//www.youtube.com/watch?v=dQw4w9WgXcQ",
    ];

    for (const url of badSchemes) {
      const res = validateAndNormalizeEmbedUrl(url);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.length).toBeGreaterThan(0);
      }
    }
  });

  it("menolak host non-whitelist, subdomain tambahan, userinfo @, port, dan backslash", () => {
    const spoofed = [
      "https://evil.com/track/4cOdK2wGLETKBW3PvgPWqT",
      "https://open.spotify.com.evil.com/track/4cOdK2wGLETKBW3PvgPWqT",
      "https://sub.open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
      "https://m.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      "https://youtube.com@evil.com/watch?v=dQw4w9WgXcQ",
      "https://open.spotify.com:8443/track/4cOdK2wGLETKBW3PvgPWqT",
      "https://open.spotify.com\\@evil.com/track/4cOdK2wGLETKBW3PvgPWqT",
    ];

    for (const url of spoofed) {
      const res = validateAndNormalizeEmbedUrl(url);
      expect(res.ok).toBe(false);
    }
  });

  it("menolak path atau ID Spotify/YouTube yang tidak valid", () => {
    const invalidTargets = [
      "https://youtu.be/short",
      "https://www.youtube.com/watch?v=toolong123456",
      "https://www.youtube.com/channel/UC1234567890",
      "https://open.spotify.com/artist/4cOdK2wGLETKBW3PvgPWqT",
      "https://open.spotify.com/track/shortid",
      "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT/extra",
    ];

    for (const url of invalidTargets) {
      const res = validateAndNormalizeEmbedUrl(url);
      expect(res.ok).toBe(false);
    }
  });
});
