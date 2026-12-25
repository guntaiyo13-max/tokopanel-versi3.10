export interface Script {
  category: string
  keyword: string
  name: string
  deskripsi: string
  urllogo: string
  features: string[]
  price: string
  linkcheckout: string
}

export interface Plan {
  name: string
  memory: number
  disk: number
  cpu: number
  price: number
  durationDays: number
}
/*
scriptbot = Kategori Script Bot
scriptweb = Kategori Script Web
scriptlainnya = Kategori Script Lainnya
*/
export const scripts: Script[] = [
  /*{
  category: "scriptbot",
  keyword: "Script bot tokyobot md terbaru",
  name: "TokyoBot-MD V1.0.0",
  deskripsi: "Script bot WhatsApp multi-device untuk kebutuhan bot serbaguna.",
  urllogo: "https://i.ibb.co.com/bgLMxw2Q/file-00000000061c8211b3f56b537eae2847.png",
  features: ["✓ Fitur modular","✓ Panduan instalasi","✓ Detail versi dikonfirmasi saat pemesanan"],
  price: "10.000",
  linkcheckout: "https://lynk.id/scriptnya/k1lk810w4qv4",
  },
  {
  category: "scriptweb",
  keyword: "Script bot tokyobot md terbaru",
  name: "TokyoBot-MD V1.0.0",
  deskripsi: "Script bot WhatsApp multi-device untuk kebutuhan bot serbaguna.",
  urllogo: "https://i.ibb.co.com/bgLMxw2Q/file-00000000061c8211b3f56b537eae2847.png",
  features: ["✓ Fitur modular","✓ Panduan instalasi","✓ Detail versi dikonfirmasi saat pemesanan"],
  price: "10.000",
  linkcheckout: "https://lynk.id/scriptnya/k1lk810w4qv4",
  },
  {
  category: "scriptlainnya",
  keyword: "Script bot tokyobot md terbaru",
  name: "TokyoBot-MD V1.0.0",
  deskripsi: "Script bot WhatsApp multi-device untuk kebutuhan bot serbaguna.",
  urllogo: "https://i.ibb.co.com/bgLMxw2Q/file-00000000061c8211b3f56b537eae2847.png",
  features: ["✓ Fitur modular","✓ Panduan instalasi","✓ Detail versi dikonfirmasi saat pemesanan"],
  price: "10.000",
  linkcheckout: "https://lynk.id/scriptnya/k1lk810w4qv4",
  },*/
]


export const plans: Plan[] = [
    {
    name: "PANEL BOT 5GB",
    memory: 5125,
    disk: 5125,
    cpu: 100,
    price: 5000,
    durationDays: 30,
  },
  {
    name: "PANEL BOT 6GB",
    memory: 6125,
    disk: 6125,
    cpu: 120,
    price: 6000,
    durationDays: 30,
  },
  {
    name: "PANEL BOT 7GB",
    memory: 7125,
    disk: 7125,
    cpu: 140,
    price: 7000,
    durationDays: 30,
  },
  {
    name: "PANEL BOT 8GB",
    memory: 8125,
    disk: 8125,
    cpu: 160,
    price: 8000,
    durationDays: 30,
  },
  {
    name: "PANEL BOT 9GB",
    memory: 9125,
    disk: 9125,
    cpu: 180,
    price: 9000,
    durationDays: 30,
  },
  {
    name: "PANEL BOT 10GB",
    memory: 10125,
    disk: 10125,
    cpu: 200,
    price: 10000,
    durationDays: 30,
  },
  {
    name: "PANEL BOT 11GB",
    memory: 11125,
    disk: 11125,
    cpu: 220,
    price: 11000,
    durationDays: 30,
  },
  {
    name: "PANEL BOT 12GB",
    memory: 12125,
    disk: 12125,
    cpu: 240,
    price: 12000,
    durationDays: 30,
  },
  {
    name: "PANEL BOT 13GB",
    memory: 13125,
    disk: 13125,
    cpu: 260,
    price: 13000,
    durationDays: 30,
  },
  {
    name: "PANEL BOT 14GB",
    memory: 14125,
    disk: 14125,
    cpu: 280,
    price: 14000,
    durationDays: 30,
  },
  {
    name: "PANEL BOT 15GB",
    memory: 15125,
    disk: 15125,
    cpu: 300,
    price: 15000,
    durationDays: 30,
  },
  {
    name: "PANEL BOT UNLIMITED",
    memory: 0,
    disk: 0,
    cpu: 0,
    price: 17000,
    durationDays: 30,
  },
]
    
