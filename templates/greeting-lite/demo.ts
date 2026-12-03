import type { PublicMusicTrack } from "@/lib/api/types";
import type { GreetingLiteContent } from "./schema";

export const greetingLiteDemoPhotoUrls: Record<string, string> = {
  "demo-greeting-1": "/demo/greeting-tea.svg",
  "demo-greeting-2": "/demo/greeting-bouquet.svg",
};

export const greetingLiteDemoMusicTrack: PublicMusicTrack = {
  trackId: "tw-langkah-manis",
  title: "Langkah Manis",
  artist: "Temu Waktu Studio",
  licenseSource: "CC0 1.0 / Orisinal Temu Waktu Gift",
  licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  filePath: "/music/langkah-manis.mp3",
  mood: "Ceria & Ringan",
  durationSec: 14,
  isActive: true,
};

export const greetingLiteDemoContent: GreetingLiteContent = {
  meta: {
    templateId: "greeting-lite",
    schemaVersion: 1,
    lang: "id",
  },
  recipient: {
    name: "Nadia",
    nickname: "",
  },
  sender: {
    name: "Fajar",
  },
  music: {
    mode: "library",
    trackId: "tw-langkah-manis",
  },
  photos: [
    {
      assetId: "demo-greeting-1",
      caption: "Secangkir teh hangat yang menemani obrolan sore kemarin.",
    },
    {
      assetId: "demo-greeting-2",
      caption: "Buket bunga sederhana sebagai tanda terima kasih yang tulus.",
    },
  ],
  scenes: {
    occasion: "terima_kasih",
    cover: {
      title: "Terima Kasih Banyak",
    },
    message: {
      text: [
        "Halo Nadia, terima kasih banyak sudah selalu meluangkan waktu untuk mendengar dan membantu di saat-saat penting minggu ini.",
        "Hal-hal kecil yang kamu lakukan dengan sabar ternyata bikin hari-hari yang padat terasa jauh lebih ringan dan tertata.",
        "Semoga kebaikan yang kamu bagikan selalu kembali dalam bentuk hal-hal baik yang kamu sukai.",
      ].join("\n\n"),
    },
    photos: {
      enabled: true,
    },
    closing: {
      text: "Semoga hari-harimu selalu terasa ringan dan penuh kebaikan.",
      signature: "Dengan tulus, Fajar",
    },
  },
};
