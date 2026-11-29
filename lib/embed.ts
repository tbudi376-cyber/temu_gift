export const ALLOWED_EMBED_HOSTS = [
  "open.spotify.com",
  "youtube.com",
  "www.youtube.com",
  "youtu.be",
  "music.youtube.com",
] as const;

export type AllowedEmbedHost = (typeof ALLOWED_EMBED_HOSTS)[number];

export type EmbedValidationResult =
  | { ok: true; provider: "spotify" | "youtube"; embedUrl: string }
  | { ok: false; error: string };

const SPOTIFY_KINDS = new Set(["track", "album", "playlist"]);
const SPOTIFY_ID_REGEX = /^[A-Za-z0-9]{16,32}$/;
const SPOTIFY_INTL_REGEX = /^intl-[A-Za-z0-9-]+$/i;
const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_PATH_KINDS = new Set(["embed", "shorts", "live"]);

function isAllowedEmbedHost(host: string): host is AllowedEmbedHost {
  return (ALLOWED_EMBED_HOSTS as readonly string[]).includes(host);
}

function getQueryParam(rawQuery: string, targetKey: string): string | null {
  if (!rawQuery) {
    return null;
  }
  const pairs = rawQuery.split("&");
  for (const pair of pairs) {
    if (!pair) {
      continue;
    }
    const eqIndex = pair.indexOf("=");
    const key = eqIndex === -1 ? pair : pair.slice(0, eqIndex);
    if (key !== targetKey) {
      continue;
    }
    return eqIndex === -1 ? "" : pair.slice(eqIndex + 1);
  }
  return null;
}

function validateSpotifySegments(segments: string[]): EmbedValidationResult {
  let kind: string | undefined;
  let id: string | undefined;

  if (segments.length === 2) {
    [kind, id] = segments;
  } else if (
    segments.length === 3 &&
    (segments[0] === "embed" || SPOTIFY_INTL_REGEX.test(segments[0]))
  ) {
    [, kind, id] = segments;
  }

  if (!kind || !id || !SPOTIFY_KINDS.has(kind)) {
    return {
      ok: false,
      error: "Tautan Spotify harus berupa track, album, atau playlist yang valid.",
    };
  }

  if (!SPOTIFY_ID_REGEX.test(id)) {
    return {
      ok: false,
      error: "ID konten Spotify tidak valid.",
    };
  }

  return {
    ok: true,
    provider: "spotify",
    embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator`,
  };
}

function validateYouTubePath(
  host: AllowedEmbedHost,
  segments: string[],
  rawQuery: string,
): EmbedValidationResult {
  if (host === "youtu.be") {
    if (segments.length !== 1 || !YOUTUBE_ID_REGEX.test(segments[0])) {
      return {
        ok: false,
        error:
          "Tautan youtu.be harus menyertakan ID video 11 karakter yang valid.",
      };
    }
    return {
      ok: true,
      provider: "youtube",
      embedUrl: `https://www.youtube-nocookie.com/embed/${segments[0]}`,
    };
  }

  if (segments.length === 1 && segments[0] === "watch") {
    const videoId = getQueryParam(rawQuery, "v");
    if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) {
      return {
        ok: false,
        error:
          "Tautan YouTube harus menyertakan parameter video (v) 11 karakter yang valid.",
      };
    }
    return {
      ok: true,
      provider: "youtube",
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
    };
  }

  if (segments.length === 2 && YOUTUBE_PATH_KINDS.has(segments[0])) {
    const videoId = segments[1];
    if (!YOUTUBE_ID_REGEX.test(videoId)) {
      return {
        ok: false,
        error: "ID video YouTube harus terdiri dari 11 karakter yang valid.",
      };
    }
    return {
      ok: true,
      provider: "youtube",
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
    };
  }

  return {
    ok: false,
    error:
      "Format tautan YouTube tidak didukung. Gunakan tautan watch, youtu.be, shorts, live, atau embed.",
  };
}

/**
 * Memvalidasi URL musik (Spotify/YouTube) dan menormalkannya ke URL embed resmi
 * tanpa skema berbahaya, userinfo, port, maupun host di luar whitelist.
 */
export function validateAndNormalizeEmbedUrl(
  rawUrl: string,
): EmbedValidationResult {
  if (typeof rawUrl !== "string") {
    return { ok: false, error: "URL musik tidak valid." };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: "URL musik tidak boleh kosong." };
  }

  if (/[\s\\<>'"]/.test(trimmed)) {
    return {
      ok: false,
      error: "URL musik mengandung karakter yang tidak valid.",
    };
  }

  if (!/^https:\/\//i.test(trimmed)) {
    if (/^http:\/\//i.test(trimmed)) {
      return { ok: false, error: "URL musik harus menggunakan protokol HTTPS." };
    }
    return {
      ok: false,
      error: "URL musik tidak valid. Gunakan tautan HTTPS dari Spotify atau YouTube.",
    };
  }

  const withoutScheme = trimmed.slice("https://".length);
  const sepMatch = withoutScheme.match(/[/?#]/);
  const sepIndex = sepMatch?.index ?? withoutScheme.length;
  const authority = withoutScheme.slice(0, sepIndex);
  const tail = withoutScheme.slice(sepIndex);

  if (!authority) {
    return { ok: false, error: "URL musik tidak menyertakan host yang valid." };
  }

  if (authority.includes("@")) {
    return {
      ok: false,
      error: "URL musik tidak boleh mengandung informasi pengguna (@).",
    };
  }

  if (authority.includes(":")) {
    return {
      ok: false,
      error: "URL musik tidak boleh menyertakan nomor port.",
    };
  }

  const host = authority.toLowerCase();
  if (!isAllowedEmbedHost(host)) {
    return {
      ok: false,
      error:
        "Host URL musik tidak diizinkan. Gunakan tautan resmi dari Spotify atau YouTube.",
    };
  }

  const hashIndex = tail.indexOf("#");
  const withoutHash = hashIndex === -1 ? tail : tail.slice(0, hashIndex);
  const queryIndex = withoutHash.indexOf("?");
  const rawPath =
    queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
  const rawQuery = queryIndex === -1 ? "" : withoutHash.slice(queryIndex + 1);

  const normalizedPath =
    rawPath.endsWith("/") && rawPath.length > 1
      ? rawPath.slice(0, -1)
      : rawPath;

  if (normalizedPath.includes("//")) {
    return { ok: false, error: "Format path URL musik tidak valid." };
  }

  const segments = normalizedPath.startsWith("/")
    ? normalizedPath.slice(1).split("/").filter((s) => s.length > 0)
    : [];

  if (host === "open.spotify.com") {
    return validateSpotifySegments(segments);
  }

  return validateYouTubePath(host, segments, rawQuery);
}
