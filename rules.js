function isPlayable(card, top, currentColor, pendingDraw) {
  if (pendingDraw > 0) {
    return card.type === "draw2" || card.type === "wildDraw4";
  }
  if (card.type === "wild" || card.type === "wildDraw4") return true;
  return card.color === currentColor ||
         card.type === top.type ||
         (card.type === "number" && top.type === "number" && card.value === top.value);
}

function applyCardEffect(card, game) {
  if (card.type === "draw2") return game.pendingDraw + 2;
  if (card.type === "wildDraw4") return game.pendingDraw + 4;
  if (card.type === "skip") {
    game.advanceTurn();
    return 0;
  }
  if (card.type === "reverse") {
    game.direction *= -1;
    if (game.players.length === 2) game.advanceTurn();
    return 0;
  }
  return 0;
}

module.exports = { isPlayable, applyCardEffect };