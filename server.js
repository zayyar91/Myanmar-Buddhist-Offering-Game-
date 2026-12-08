import express from "express";
import http from "node:http";
import { Server } from "socket.io";
import { TikTokLiveConnection, WebcastEvent } from "tiktok-live-connector";

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
const USERNAME = (process.env.TIKTOK_USERNAME || "zynttservice").replace(/^@/, "");
const DEMO_MODE = String(process.env.DEMO_MODE || "false").toLowerCase() === "true";
const players = new Map();
let liveConnection = null;
let connecting = false;
let roomId = null;
let lastError = null;
let retryTimer = null;

app.use(express.static("public"));
app.get("/health", (_req, res) => res.json({
  ok: true,
  username: USERNAME,
  demoMode: DEMO_MODE,
  connected: Boolean(liveConnection?.isConnected),
  connecting,
  roomId,
  players: players.size,
  lastError
}));

function sendBoard() {
  io.emit("board", [...players.values()].sort((a, b) => b.points - a.points));
}

function addGift(data = {}) {
  const user = data.user || {};
  const uniqueId = user.uniqueId || user.unique_id || user.nickname || "TikTok user";
  const gift = data.extendedGiftInfo || data.giftDetails || data.gift || {};
  const diamonds = Number(gift.diamondCount || gift.diamond_count || 1);
  const repeat = Math.max(1, Number(data.repeatCount || data.repeat_count || 1));
  const giftType = Number(data.giftType ?? data.gift_type ?? 0);
  if (giftType === 1 && data.repeatEnd === false) return;

  const old = players.get(uniqueId) || { points: 0 };
  players.set(uniqueId, {
    uniqueId,
    nickname: user.nickname || uniqueId,
    avatar: user.profilePictureUrl || user.profile_picture_url || user.profilePicture?.url?.[0] || old.avatar || "",
    points: old.points + Math.max(1, diamonds) * repeat
  });
  sendBoard();
}

async function connectTikTok() {
  if (DEMO_MODE || connecting || liveConnection?.isConnected) return;
  connecting = true;
  try {
    liveConnection = new TikTokLiveConnection(USERNAME, {
      processInitialData: false,
      fetchRoomInfoOnConnect: true,
      enableExtendedGiftInfo: true
    });
    liveConnection.on(WebcastEvent.GIFT, addGift);
    liveConnection.on("disconnected", () => {
      connecting = false;
      console.log("TikTok disconnected");
      scheduleReconnect();
    });
    liveConnection.on("error", err => {
      lastError = String(err?.message || err);
      console.error("TikTok event error:", lastError);
    });

    roomId = await liveConnection.fetchRoomId();
    console.log("Resolved TikTok LIVE room ID:", roomId);
    await liveConnection.connect(roomId);
    lastError = null;
    console.log("Connected to TikTok LIVE:", USERNAME);
  } catch (err) {
    lastError = String(err?.message || err);
    console.error("TikTok connection failed:", lastError);
    scheduleReconnect();
  } finally {
    connecting = false;
  }
}

function scheduleReconnect() {
  if (DEMO_MODE || retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    connectTikTok();
  }, 30000);
}

io.on("connection", socket => {
  socket.emit("board", [...players.values()].sort((a, b) => b.points - a.points));
  socket.emit("status", {
    username: USERNAME,
    demoMode: DEMO_MODE,
    connected: Boolean(liveConnection?.isConnected),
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
