import type { PublicMusicTrack } from "@/lib/api/types";
import type { AnniversaryContent } from "./schema";

export const anniversaryDemoPhotoUrls: Record<string, string> = {
  "demo-anniv-1": "/demo/anniversary-coffee.svg",
  "demo-anniv-2": "/demo/anniversary-rain.svg",
  "demo-anniv-3": "/demo/anniversary-hill.svg",
  "demo-anniv-4": "/demo/anniversary-lantern.svg",
};

export const anniversaryDemoMusicTrack: PublicMusicTrack = {
  trackId: "tw-hangat-senja",
  title: "Hangat Senja",
  artist: "Temu Waktu Studio",
  licenseSource: "CC0 1.0 / Orisinal Temu Waktu Gift",
  licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  filePath: "/music/hangat-senja.mp3",
  mood: "Hangat & Tenang",
  durationSec: 16,
  isActive: true,
};

export const anniversaryDemoContent: AnniversaryContent = {
  meta: {
    templateId: "anniversary",
    schemaVersion: 1,
    lang: "id",
  },
  recipient: {
    name: "Rani",
    nickname: "Ran",
  },
  sender: {
    name: "Dito",
  },
  music: {
    mode: "library",
    trackId: "tw-hangat-senja",
  },
  photos: [
    {
      assetId: "demo-anniv-1",
      caption: "Dua cangkir kopi hangat dan obrolan pertama di kafe sudut kota.",
    },
    {
      assetId: "demo-anniv-2",
      caption: "Menunggu hujan sore reda dari balik jendela kecil yang hangat.",
    },
    {
      assetId: "demo-anniv-3",
      caption: "Senja keemasan di bangku kayu perbukitan yang tenang.",
    },
    {
      assetId: "demo-anniv-4",
      caption: "Cahaya lentera malam memantul tenang di permukaan danau.",
    },
  ],
  scenes: {
    loading: {
      text: "Membuka lembar kenangan kita...",
    },
    hook: {
      text: "Sudah siap menelusuri jejak kecil dua tahun ini?",
      nickname: "Ran",
    },
    hero: {
      title: "Dua Tahun Berjalan Bersama",
      subtitle:
        "Dari dua cangkir kopi sore sampai malam penuh cahaya lentera, setiap langkah terasa lebih ringan bersamamu.",
      cta: "Telusuri Cerita",
    },
    timeline: {
      items: [
        {
          date: "12 Mei 2024",
          title: "Kopi Sore Pertama",
          text: "Obrolan ringan soal buku dan lagu favorit ternyata berlanjut sampai lampu kafe mulai dinyalakan.",
          photoIndex: 0,
        },
        {
          date: "19 Agustus 2024",
          title: "Berteduh Saat Hujan",
          text: "Terjebak gerimis sore di beranda kecil, tapi rasanya justru jadi jeda paling tenang sepanjang minggu.",
          photoIndex: 1,
        },
        {
          date: "04 Januari 2025",
          title: "Senja di Bangku Kayu",
          text: "Menyaksikan langit berubah keemasan sambil menyusun daftar tempat baru yang ingin kita kunjungi pelan-pelan.",
          photoIndex: 2,
        },
        {
          date: "12 Mei 2026",
          title: "Malam Penuh Lentera",
          text: "Merayakan dua tahun berjalan searah dengan tawa yang tetap sama hangatnya seperti hari pertama.",
          photoIndex: 3,
        },
      ],
    },
    gallery: {
      enabled: true,
      captionsFromPhotos: true,
    },
    letter: {
      enabled: true,
      text: [
        "Terima kasih sudah menemaniku melewati hari-hari biasa hingga momen paling berkesan selama dua tahun ini, Ran.",
        "Aku paling suka caramu membuat hal-hal sederhana—mulai dari mencari tempat berteduh waktu hujan sampai jalan sore tanpa tujuan—selalu terasa seperti pulang.",
        "Semoga di tahun-tahun berikutnya, kita tetap punya banyak waktu luang untuk tertawa, saling mendengarkan, dan menambah cerita baru bersama.",
      ].join("\n\n"),
    },
    interactive: {
      enabled: true,
      question:
        "Akhir pekan ini mau merayakan dua tahun kita dengan kopi sore di tempat biasa?",
      yesLabel: "Mau banget!",
      noLabel: "Hmm, nanti dulu",
      afterYes:
        "Asyik! Aku tunggu di kedai sudut jalan jam empat sore nanti, ya.",
    },
    closing: {
      headline: "Untuk Tahun-Tahun Berikutnya",
      date: "12 Mei 2026",
      message: "Semoga langkah kita selalu searah, hangat, dan penuh rasa syukur.",
    },
  },
};
