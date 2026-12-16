const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA = path.join(ROOT, "data");
const UPLOADS = path.join(ROOT, "public", "uploads");
const PRODUCTS_FILE = path.join(DATA, "products.json");
const ORDERS_FILE = path.join(DATA, "orders.json");

fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(UPLOADS, { recursive: true });

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch { return fallback; }
}
function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}
if (!fs.existsSync(PRODUCTS_FILE)) writeJson(PRODUCTS_FILE, [
  { id: 1, name: "MASHUP PROJECT VOL. 01", category: "Project FLM", price: 25000, description: "Project FLM mashup siap edit.", preview: "", cover: "FLM 01", active: true },
  { id: 2, name: "DJ DROP PRESET", category: "Preset", price: 15000, description: "Preset untuk membentuk karakter drop.", preview: "", cover: "DROP", active: true },
  { id: 3, name: "VOCAL CHOP SAMPLE", category: "Sample Pack", price: 12000, description: "Sample vocal chop untuk remix dan mashup.", preview: "", cover: "VOCAL", active: true }
]);
if (!fs.existsSync(ORDERS_FILE)) writeJson(ORDERS_FILE, []);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  name: "flm.sid",
  secret: process.env.SESSION_SECRET || "PLEASE-CHANGE-THIS-SESSION-SECRET",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(ROOT, "public")));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS),
  filename: (req, file, cb) => {
    const safe = file.originalname.toLowerCase().replace(/[^a-z0-9._-]/g, "-").slice(-70);
    cb(null, Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "-" + safe);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "image/png", "image/jpeg", "image/webp"];
    cb(allowed.includes(file.mimetype) ? null : new Error("Format file tidak didukung."), allowed.includes(file.mimetype));
  }
});

const adminUser = process.env.ADMIN_USERNAME || "admin";
const adminHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || "GantiPasswordAdmin123!", 10);
const waNumber = process.env.WHATSAPP_ADMIN || "6281234567890";

function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  res.status(401).json({ error: "Silakan login sebagai admin." });
}

app.get("/api/config", (req, res) => res.json({ whatsapp: waNumber }));
app.get("/api/products", (req, res) => {
  res.json(readJson(PRODUCTS_FILE, []).filter(p => p.active !== false));
});
app.post("/api/orders", (req, res) => {
  const { customer, whatsapp, items, total, note } = req.body || {};
  if (!customer || !whatsapp || !Array.isArray(items) || !items.length || !Number.isFinite(Number(total))) {
    return res.status(400).json({ error: "Data pesanan belum lengkap." });
  }
  const products = readJson(PRODUCTS_FILE, []);
  const verifiedItems = [];
  for (const item of items) {
    const product = products.find(p => p.id === Number(item.id) && p.active !== false);
    const qty = Math.max(1, Math.min(99, Number(item.qty) || 1));
    if (!product) return res.status(400).json({ error: "Ada produk yang sudah tidak tersedia." });
    verifiedItems.push({ id: product.id, name: product.name, price: product.price, qty });
  }
  const actualTotal = verifiedItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const orders = readJson(ORDERS_FILE, []);
  const order = {
    id: "FLM-" + Date.now().toString().slice(-8),
    customer: String(customer).slice(0, 100),
    whatsapp: String(whatsapp).slice(0, 30),
    items: verifiedItems,
    total: actualTotal,
    note: String(note || "").slice(0, 500),
    status: "Menunggu pembayaran",
    createdAt: new Date().toISOString()
  };
  orders.unshift(order);
  writeJson(ORDERS_FILE, orders);
  res.status(201).json({ order });
});

app.post("/api/admin/login", (req, res) => {
  const { username, password } = req.body || {};
  if (username === adminUser && bcrypt.compareSync(String(password || ""), adminHash)) {
    req.session.isAdmin = true;
    return res.json({ ok: true });
  }
  res.status(401).json({ error: "Username atau password salah." });
});
app.post("/api/admin/logout", requireAdmin, (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});
app.get("/api/admin/me", (req, res) => res.json({ loggedIn: !!(req.session && req.session.isAdmin) }));
app.get("/api/admin/products", requireAdmin, (req, res) => res.json(readJson(PRODUCTS_FILE, [])));
app.post("/api/admin/products", requireAdmin, upload.fields([{ name: "preview", maxCount: 1 }, { name: "coverImage", maxCount: 1 }]), (req, res) => {
  const products = readJson(PRODUCTS_FILE, []);
  const body = req.body;
  const id = body.id ? Number(body.id) : Date.now();
  const old = products.find(p => p.id === id);
  const preview = req.files.preview?.[0] ? "/uploads/" + req.files.preview[0].filename : (old?.preview || "");
  const coverImage = req.files.coverImage?.[0] ? "/uploads/" + req.files.coverImage[0].filename : (old?.coverImage || "");
  const product = {
    id,
    name: String(body.name || "").trim().slice(0, 100),
    category: String(body.category || "Project FLM").slice(0, 40),
    price: Math.max(0, Number(body.price) || 0),
    description: String(body.description || "").slice(0, 300),
    preview,
    cover: String(body.cover || "FLM").slice(0, 20),
    coverImage,
    active: body.active !== "false"
  };
  if (!product.name) return res.status(400).json({ error: "Nama produk wajib diisi." });
  const index = products.findIndex(p => p.id === id);
  if (index >= 0) products[index] = product; else products.unshift(product);
  writeJson(PRODUCTS_FILE, products);
  res.json({ product });
});
app.delete("/api/admin/products/:id", requireAdmin, (req, res) => {
  const products = readJson(PRODUCTS_FILE, []);
  writeJson(PRODUCTS_FILE, products.filter(p => p.id !== Number(req.params.id)));
  res.json({ ok: true });
});
app.get("/api/admin/orders", requireAdmin, (req, res) => res.json(readJson(ORDERS_FILE, [])));
app.patch("/api/admin/orders/:id", requireAdmin, (req, res) => {
  const allowed = ["Menunggu pembayaran", "Menunggu verifikasi", "Lunas", "Dibatalkan"];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ error: "Status tidak valid." });
  const orders = readJson(ORDERS_FILE, []);
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: "Pesanan tidak ditemukan." });
  order.status = req.body.status;
  writeJson(ORDERS_FILE, orders);
  res.json({ order });
});

app.get("/admin", (req, res) => res.sendFile(path.join(ROOT, "public", "admin.html")));
app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(400).json({ error: err.message || "Terjadi kesalahan." });
});
app.listen(PORT, () => console.log(`FLM STORE berjalan di http://localhost:${PORT}`));
