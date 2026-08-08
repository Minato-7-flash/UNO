const { createDeck, shuffle } = require("./deck");
const { isPlayable, applyCardEffect } = require("./rules");
const crypto = require("crypto");

const rooms = new Map();

function makeCode() {
  let code;
  do code = crypto.randomBytes(3).toString("hex").toUpperCase();
  while (rooms.has(code));
  return code;
}

function createRoom(store, socketId, name) {
  const room = new Room(makeCode(), socketId, name);
  store.set(room.code, room);
  rooms.set(room.code, room);
  return room;
}

function getRoom(store, code) {
  return store.get(String(code || "").toUpperCase());
}

function joinRoom(store, code, socketId, name) {
  const room = getRoom(store, code);
  if (!room) return { ok:false, error:"Room not found." };
  if (room.started) return { ok:false, error:"Game already started." };
  if (room.players.length >= 10) return { ok:false, error:"Room is full." };
  room.players.push({ id:socketId, name:(name || "Player").slice(0,20), hand:[] });
  return { ok:true, room };
}

function leaveRoom(store, socketId) {
  for (const room of store.values()) {
    const i = room.players.findIndex(p => p.id === socketId);
    if (i !== -1) {
      room.players.splice(i, 1);
      if (room.host === socketId) room.host = room.players[0]?.id;
      if (!room.players.length) store.delete(room.code);
      return room;
    }
  }
  return null;
}

class Room {
  constructor(code, host, name) {
    this.code = code;
    this.host = host;
    this.players = [{ id:host, name:(name || "Player").slice(0,20), hand:[] }];
    this.started = false;
    this.deck = [];
    this.discard = [];
    this.turn = 0;
    this.direction = 1;
    this.pendingDraw = 0;
    this.currentColor = null;
    this.winner = null;
  }

  start() {
    if (this.started || this.players.length < 2) return false;
    this.started = true;
    this.deck = shuffle(createDeck());
    for (const p of this.players) p.hand = this.deck.splice(0, 7);
    let first = this.deck.pop();
    while (first.type === "wild" || first.type === "wildDraw4") {
      this.deck.unshift(first);
      first = this.deck.pop();
    }
    this.discard = [first];
    this.currentColor = first.color;
    this.turn = 0;
  }

  stateForAll() {
    return {
      code:this.code,
      started:this.started,
      turnPlayer:this.players[this.turn]?.id,
      direction:this.direction,
      currentColor:this.currentColor,
      top:this.discard[this.discard.length-1],
      deckCount:this.deck.length,
      winner:this.winner,
      players:this.players.map(p => ({
        id:p.id, name:p.name, count:p.hand.length
      })),
      hands:Object.fromEntries(this.players.map(p => [p.id, p.hand]))
    };
  }

  player(id) { return this.players.find(p => p.id === id); }

  play(id, cardId, chosenColor) {
    if (this.winner) return {ok:false,error:"Game is over."};
    const index = this.players.findIndex(p => p.id === id);
    if (index !== this.turn) return {ok:false,error:"It is not your turn."};
    const p = this.players[index];
    const ci = p.hand.findIndex(c => c.id === cardId);
    if (ci < 0) return {ok:false,error:"Card not found."};
    const card = p.hand[ci];

    if (!isPlayable(card, this.discard.at(-1), this.currentColor, this.pendingDraw))
      return {ok:false,error:"You cannot play that card."};

    if ((card.type === "wild" || card.type === "wildDraw4") && !["red","blue","green","yellow"].includes(chosenColor))
      return {ok:false,error:"Choose a color."};

    p.hand.splice(ci,1);
    this.discard.push(card);
    this.pendingDraw = applyCardEffect(card, this);

    this.currentColor = card.color || chosenColor || card.color;

    if (p.hand.length >= 25) {
      this.winner = null;
      this.removePlayer(index);
      return {ok:true};
    }
    if (p.hand.length === 0) {
      this.winner = p.id;
      return {ok:true};
    }

    this.advanceTurn();
    return {ok:true};
  }

  draw(id) {
    const index = this.players.findIndex(p => p.id === id);
    if (index !== this.turn) return {ok:false,error:"It is not your turn."};
    const p = this.players[index];

    if (this.pendingDraw > 0) {
      for (let i=0;i<this.pendingDraw;i++) p.hand.push(this.takeCard());
      this.pendingDraw = 0;
      this.advanceTurn();
      return {ok:true};
    }

    p.hand.push(this.takeCard());
    this.advanceTurn();
    return {ok:true};
  }

  takeCard() {
    if (!this.deck.length) this.refill();
    return this.deck.pop();
  }

  refill() {
    if (this.discard.length <= 1) return;
    const top = this.discard.pop();
    this.deck = shuffle(this.discard);
    this.discard = [top];
  }

  advanceTurn() {
    if (!this.players.length) return;
    this.turn = (this.turn + this.direction + this.players.length) % this.players.length;
  }

  removePlayer(index) {
    this.players.splice(index,1);
    if (!this.players.length) return;
    if (this.turn >= this.players.length) this.turn = 0;
  }
}

module.exports = { createRoom, getRoom, joinRoom, leaveRoom };