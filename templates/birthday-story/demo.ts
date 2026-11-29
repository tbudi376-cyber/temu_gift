import type { BirthdayStoryContent } from "./schema";

export const birthdayStoryDemoPhotoUrls: Record<string, string> = {
  "demo-photo-1": "/demo/birthday-cake.svg",
  "demo-photo-2": "/demo/birthday-picnic.svg",
  "demo-photo-3": "/demo/birthday-sparkler.svg",
};

export const birthdayStoryDemoContent: BirthdayStoryContent = {
  meta: {
    templateId: "birthday-story",
    schemaVersion: 1,
    lang: "id",
  },
  recipient: {
    name: "Sari",
    nickname: "Sar",
  },
  sender: {
    name: "Bimo",
  },
  music: {
    mode: "none",
  },
  photos: [
    {
      assetId: "demo-photo-1",
      caption: "Kue sederhana dengan tiga lilin harapan.",
    },
    {
      assetId: "demo-photo-2",
      caption: "Piknik sore di taman kota waktu akhir pekan.",
    },
    {
      assetId: "demo-photo-3",
      caption: "Cahaya kecil menutup hari yang penuh tawa.",
    },
  ],
  scenes: {
    intro: {
      lines: [
        "Halo Sari,",
        "",
        "Hari ini ada halaman kecil spesial buatmu.",
        "Pelan-pelan dibaca sampai akhir, ya.",
      ],
    },
    quiz: {
      enabled: true,
      questions: [
        {
          q: "Minuman andalan waktu kita piknik di taman kota kemarin?",
          options: ["Es teh melati", "Es jeruk peras", "Kopi susu dingin"],
          correctIndex: 0,
        },
        {
          q: "Jam berapa kita paling sering mulai cari camilan sore?",
          options: ["Jam 2 siang", "Jam 4 sore", "Jam 7 malam"],
          correctIndex: 1,
        },
        {
          q: "Hal kecil apa yang selalu bikin suasana langsung cair?",
          options: [
            "Playlist lagu nostalgia",
            "Cerita salah naik bus",
            "Kue hangat baru matang",
          ],
          correctIndex: 2,
        },
      ],
    },
    letter: {
      enabled: true,
      paragraphs: [
        "Selamat bertambah usia, Sari. Terima kasih sudah selalu membawa energi yang tenang dan hangat di setiap obrolan ringan maupun hari-hari yang padat.",
        "Semoga di babak baru ini, langkahmu makin mantap, hal-hal baik datang tepat waktu, dan selalu ada alasan sederhana untuk tersenyum setiap hari.",
        "Kapan pun butuh teman ngobrol sambil minum teh hangat di taman, tinggal kabari saja seperti biasa.",
      ],
      signature: "Sahabat piknikmu, Bimo",
    },
    finale: {
      headline: "Selamat Ulang Tahun, Sari!",
      polaroidPhotoIndex: 0,
      polaroidCaption: "Lilin kecil dan sore paling hangat.",
    },
  },
};
