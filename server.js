import express from "express";
import http from "node:http";
import { Server } from "socket.io";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { TikLiveClient } = require("tiklive-live");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
const USERNAME = (process.env.TIKTOK_USERNAME || "zynttservice").replace(/^@/, "");
const TIKLIVE_API_KEY = process.env.TIKLIVE_API_KEY || "";
const DEMO_MODE = String(process.env.DEMO_MODE || "false").toLowerCase() === "true";
const players = new Map();
let liveConnection = null;
let connected = false;
let connecting = false;
let roomId = null;
let lastError = null;
let liveStatus = null;
let retryTimer = null;

app.use(express.static("public"));
app.get("/health", (_req, res) => res.json({
  ok: true,
  username: USERNAME,
  demoMode: DEMO_MODE,
  apiKeyConfigured: Boolean(TIKLIVE_API_KEY),
  connected,
  connecting,
  roomId,
  players: players.size,
  lastError,
  liveStatus
}));

app.get("/debug/live", async (_req, res) => {
  if (!TIKLIVE_API_KEY) return res.status(400).json({ ok: false, error: "Missing TIKLIVE_API_KEY" });
  try {
    const response = await fetch(`https://api.tiklive.eu/v1/live/${encodeURIComponent(USERNAME)}`, {
      headers: { "X-API-Key": TIKLIVE_API_KEY }
    });
    const body = await response.json();
    liveStatus = body;
    res.status(response.status).json(body);
  } catch (err) {
    res.status(502).json({ ok: false, error: String(err?.message || err) });
  }
});

function sendBoard() {
  io.emit("board", [...players.values()].sort((a, b) => b.points - a.points));
}

function addGift(data = {}) {
  const user = data.user || {};
  const uniqueId = user.uniqueId || user.nickname || "TikTok user";
  const diamonds = Math.max(1, Number(data.diamondCount || 1));
  const repeat = Math.max(1, Number(data.repeatCount || 1));
  if (Number(data.giftType) === 1 && data.repeatEnd === false) return;

  const old = players.get(uniqueId) || { points: 0 };
  players.set(uniqueId, {
    uniqueId,
    nickname: user.nickname || uniqueId,
    avatar: user.avatar || old.avatar || "",
    points: old.points + diamonds * repeat
  });
  sendBoard();
}

async function connectTikTok() {
  if (DEMO_MODE || connecting || connected) return;
  if (!TIKLIVE_API_KEY) {
    lastError = "Missing TIKLIVE_API_KEY environment variable";
    console.error(lastError);
    return;
  }

  connecting = true;
  try {
    liveConnection = new TikLiveClient(USERNAME, { apiKey: TIKLIVE_API_KEY });
    liveConnection.on("ready", data => {
      console.log("TikLive API key accepted; session ready:", data?.plan || "plan unknown");
      lastError = null;
    });
    liveConnection.on("live", data => {
      liveStatus = data;
      console.log("TikTok LIVE status:", JSON.stringify(data));
      io.emit("status", { username: USERNAME, connected, roomId, live: data?.isLive, error: lastError });
    });
    liveConnection.on("connected", data => {
      connected = true;
      roomId = data?.roomId || roomId;
      lastError = null;
      console.log("Connected to TikTok LIVE:", USERNAME, "room:", roomId);
      io.emit("status", { username: USERNAME, connected, roomId, error: null });
    });
    liveConnection.on("disconnected", data => {
      connected = false;
      console.log("TikTok LIVE disconnected:", data?.reason || "unknown");
      scheduleReconnect();
    });
    liveConnection.on("gift", addGift);
    liveConnection.on("error", err => {
      lastError = String(err?.message || err);
      console.error("TikLive connection error:", JSON.stringify(err, Object.getOwnPropertyNames(err || {})));
      io.emit("status", { username: USERNAME, connected, roomId, error: lastError });
    });
    liveConnection.on("end", data => {
      connected = false;
      lastError = String(data?.reason || "TikLive session ended");
      scheduleReconnect();
    });

    await liveConnection.connect();
  } catch (err) {
    connected = false;
    lastError = String(err?.message || err);
    console.error("TikLive connection failed:", JSON.stringify(err, Object.getOwnPropertyNames(err || {})));
    scheduleReconnect();
  } finally {
    connecting = false;
  }
}

function scheduleReconnect() {
  if (DEMO_MODE || retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    liveConnection = null;
    connectTikTok();
  }, 30000);
}

io.on("connection", socket => {
  socket.emit("board", [...players.values()].sort((a, b) => b.points - a.points));
  socket.emit("status", {
    username: USERNAME,
    demoMode: DEMO_MODE,
    connected,
    roomId,
    error: lastError
  });
});

if (DEMO_MODE) {
  setInterval(() => {
    const id = "demo_gifter";
    const old = players.get(id) || { uniqueId: id, nickname: id, avatar: "", points: 0 };
    old.points += 10;
    players.set(id, old);
    sendBoard();
  }, 5000);
}

server.listen(PORT, () => {
  console.log("Game server listening on", PORT);
  if (!DEMO_MODE) connectTikTok();
});
