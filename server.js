const path = require("path");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { createRoom, getRoom, joinRoom, leaveRoom } = require("./game/room");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const rooms = new Map();

app.use(express.static(path.join(__dirname, "..", "client")));

app.get("/health", (_req, res) => res.json({ ok: true }));

io.on("connection", (socket) => {
  socket.on("createRoom", ({ name }, cb) => {
    const room = createRoom(rooms, socket.id, name);
    socket.join(room.code);
    cb({ ok: true, room: publicRoom(room) });
  });

  socket.on("joinRoom", ({ code, name }, cb) => {
    const room = joinRoom(rooms, code, socket.id, name);
    if (!room.ok) return cb(room);
    socket.join(room.room.code);
    io.to(room.room.code).emit("roomUpdate", publicRoom(room.room));
    cb({ ok: true, room: publicRoom(room.room) });
  });

  socket.on("startGame", ({ code }, cb) => {
    const room = getRoom(rooms, code);
    if (!room || room.host !== socket.id) return cb({ ok:false, error:"Only the host can start." });
    room.start();
    io.to(code).emit("gameState", room.stateForAll());
    cb({ ok:true });
  });

  socket.on("playCard", ({ code, cardId, chosenColor }, cb) => {
    const room = getRoom(rooms, code);
    if (!room) return cb({ ok:false, error:"Room not found." });
    const result = room.play(socket.id, cardId, chosenColor);
    if (!result.ok) return cb(result);
    io.to(code).emit("gameState", room.stateForAll());
    cb({ ok:true });
  });

  socket.on("drawCard", ({ code }, cb) => {
    const room = getRoom(rooms, code);
    if (!room) return cb({ ok:false, error:"Room not found." });
    const result = room.draw(socket.id);
    if (!result.ok) return cb(result);
    io.to(code).emit("gameState", room.stateForAll());
    cb({ ok:true });
  });

  socket.on("chat", ({ code, text }) => {
    const room = getRoom(rooms, code);
    if (!room || !text?.trim()) return;
    const player = room.players.find(p => p.id === socket.id);
    io.to(code).emit("chat", { name: player?.name || "Player", text: text.trim().slice(0,300) });
  });

  socket.on("disconnect", () => {
    const room = leaveRoom(rooms, socket.id);
    if (room) {
      io.to(room.code).emit("roomUpdate", publicRoom(room));
      if (room.started) io.to(room.code).emit("gameState", room.stateForAll());
    }
  });
});

function publicRoom(room) {
  return {
    code: room.code,
    host: room.host,
    started: room.started,
    players: room.players.map(p => ({ id:p.id, name:p.name }))
  };
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Card Clash running on http://localhost:${PORT}`));