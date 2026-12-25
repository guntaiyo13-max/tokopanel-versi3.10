// data/config.ts 
export interface EggConfig {
  id: number
  nama: string
  harga: number
}

export const pterodactylConfig = { 
  // Private Server Configuration
  private: {
    domain: "https://serverpanelprivate.tokopanel.store",
    apiKey: process.env.PANEL_APIKEY_PRIVATE,
    nests: "5", 
    eggs: [  
      { id: 15, nama: "Node.js", harga: 0, catatan: "untuk menjalankan Bot WhatsApp dan Telegram  Node.js" },
      { id: 16, nama: "Python", harga: 3000, catatan: "untuk menjalankan Bot Discord dan Telegram Python" }
    ],
    defaultEggId: 15, // ID egg default
    location: "1", 
  },
  // Public Server Configuration
  public: {
    domain: "https://doomsdayprime-private.panelshop.biz.id",
    apiKey: process.env.PANEL_APIKEY_PUBLIC,
    nests: "5", 
    eggs: [  
      { id: 15, nama: "Node.js", harga: 0, catatan: "untuk menjalankan Bot WhatsApp dan Telegram  Node.js" },
      //{ id: 16, nama: "Python", harga: 3000, catatan: "untuk menjalankan Bot Discord dan Telegram Python" }
    ],
    defaultEggId: 15, // ID egg default
    location: "1",
  },
  // Shared settings (not needed if different)
  nestsGame: "2",
  eggSamp: "16",
}

const emailSenderUser = process.env.GMAIL_USER || "mail.mts4youxd425@gmail.com"

export const appConfig = {
  whatsappGroupLink: "https://whatsapp.com/channel/0029VbBHzkt1t90Z4H55f638",
  LinkTutorial: "https://youtu.be/OYuigq0zpjc?si=E-EB-eq-e2dNNEcM", // link tutorial YouTube
  LinkWebsite: "https://www.tokopanel.store",
  nameHost: "TokoPanel X MTS4YOU", // nama host 
  fee: 0.03, // 2%
  garansi: {
    warrantyDays: 30, // Limit hari
    replaceLimit: 5, // Limit replace/claim
    compensationDays: 7,
  },
  pay: {
    api_key: process.env.SAKURUPIAH_APIKEY,
    api_id: process.env.SAKURUPIAH_ID,
  },
  emailSender: {
    host: emailSenderUser,
    port: 587, // ga usa di ubah, ga guna 
    secure: false, // false in
    auth: {
      user: emailSenderUser,
      pass: process.env.GMAIL_PASSWORD, // sandi aplikasi 
    },
    from: process.env.GMAIL_FROM || `Tukang Panel <${emailSenderUser}>`,
  }, // ganti sendiri 
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN || "",
    ownerId: "7015524549",
    channelId: "@TokoPanel_Testimonitrx",
  },
  mongodb: {
    uri: process.env.MONGODB_URL, // url mongo mu
dbName: "Congor",
  },
  socialMedia: {
    whatsapp: "https://wa.me/6289513452028",
    telegram: "https://t.me/mts4youxd",
    tiktok: "https://www.tiktok.com/@mts4you.xd",
    instagram: "https://www.instagram.com/ig_mtsstore",
    channelWaDMP: "https://whatsapp.com/channel/0029VaFHccBBFLgPXz1d6o45",
    channelWa: "https://whatsapp.com/channel/0029VbBHzkt1t90Z4H55f638", // link ch wa
    channelTele: "https://t.me/TokoPanel_Testimonitrx", // link ch tele
    link: "https://lynk.id/scriptnya/page/script-bot-free",
  },
  Server_Images: {
  Public: "https://i.ibb.co.com/1wXrzyD/file-0000000090d09211a6b2acd0511f2775.png",
  Private: "https://files.catbox.moe/i687wy.jpg",
}
}
