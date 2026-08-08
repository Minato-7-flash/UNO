const $ = id => document.getElementById(id);
let pendingWildCard = null;

function show(id) {
  ["lobby","waitingRoom","game"].forEach(x => $(x).classList.add("hidden"));
  $(id).classList.remove("hidden");
}

function error(msg){ $("error").textContent = msg; }

$("createRoom").onclick = () => {
  const name = $("playerName").value.trim() || "Player";
  socket.emit("createRoom",{name},res=>{
    if(!res.ok)return error(res.error);
    room=res.room;
    renderRoom(room);
    show("waitingRoom");
  });
};

$("joinRoom").onclick = () => {
  const name = $("playerName").value.trim() || "Player";
  const code = $("roomCode").value.trim().toUpperCase();
  socket.emit("joinRoom",{code,name},res=>{
    if(!res.ok)return error(res.error);
    room=res.room;
    renderRoom(room);
    show("waitingRoom");
  });
};

$("startGame").onclick = () => {
  socket.emit("startGame",{code:room.code},res=>{if(!res.ok) alert(res.error)});
};

function renderRoom(r){
  room=r;
  $("roomDisplay").textContent=r.code;
  $("playerList").innerHTML=r.players.map(p=>`<li>${escapeHtml(p.name)}</li>`).join("");
}

socket.on("roomUpdate",renderRoom);

socket.on("gameState",state=>{
  gameState=state;
  show("game");
  $("roomSmall").textContent=state.code;
  $("chatContainer").classList.remove("hidden");
  renderGame();
});

function renderGame(){
  const s=gameState;
  const me=s.hands[socket.id]||[];
  $("turnIndicator").textContent=s.turnPlayer===socket.id?"Your turn":"Opponent's turn";
  $("playedCard").className=`card ${s.top.type==="wild"||s.top.type==="wildDraw4"?"wild":s.top.color}`;
  $("playedCard").textContent=label(s.top);
  $("opponents").innerHTML=s.players.filter(p=>p.id!==socket.id)
    .map(p=>`<div class="opponent">👤 ${escapeHtml(p.name)} — ${p.count} cards</div>`).join("");
  $("hand").innerHTML=me.map(c=>{
    const cls=c.type==="wild"||c.type==="wildDraw4"?"wild":c.color;
    return `<button class="handcard card ${cls}" onclick="play('${c.id}')">${label(c)}</button>`;
  }).join("");
  if(s.winner){
    const winner=s.players.find(p=>p.id===s.winner);
    $("winnerText").textContent=`🏆 ${winner?.name||"Winner"} wins!`;
    $("gameOver").classList.remove("hidden");
  }
}

window.play = function(cardId){
  const card=(gameState.hands[socket.id]||[]).find(c=>c.id===cardId);
  if(!card)return;
  if(card.type==="wild"||card.type==="wildDraw4"){
    pendingWildCard=cardId;
    $("colorPicker").classList.remove("hidden");
  }else sendPlay(cardId,null);
};

document.querySelectorAll(".colors button").forEach(btn=>{
  btn.onclick=()=>{ $("colorPicker").classList.add("hidden"); sendPlay(pendingWildCard,btn.dataset.color); };
});

function sendPlay(cardId,color){
  socket.emit("playCard",{code:room.code,cardId,chosenColor:color},res=>{if(!res.ok)alert(res.error)});
}

$("drawButton").onclick=()=>{
  socket.emit("drawCard",{code:room.code},res=>{if(!res.ok)alert(res.error)});
};

$("sendChat").onclick=sendChat;
$("chatText").addEventListener("keydown",e=>{if(e.key==="Enter")sendChat()});
function sendChat(){
  const text=$("chatText").value.trim(); if(!text)return;
  socket.emit("chat",{code:room.code,text}); $("chatText").value="";
}
socket.on("chat",m=>{
  const box=$("chatMessages");
  box.innerHTML+=`<div><b>${escapeHtml(m.name)}:</b> ${escapeHtml(m.text)}</div>`;
  box.scrollTop=box.scrollHeight;
});

function label(c){
  if(c.type==="number")return c.value;
  return ({skip:"SKIP",reverse:"↔",draw2:"+2",wild:"WILD",wildDraw4:"+4"})[c.type]||c.type;
}
function escapeHtml(x){
  return String(x).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]));
}