let nextId = 1;
const colors = ["red","blue","green","yellow"];

function card(color, type, value = null) {
  return { id:`c${nextId++}`, color, type, value };
}

function createDeck() {
  const deck = [];
  for (const color of colors) {
    for (let n=0;n<=9;n++) {
      deck.push(card(color, "number", n));
      if (n !== 0) deck.push(card(color, "number", n));
    }
    for (const type of ["skip","reverse","draw2"]) {
      deck.push(card(color,type));
      deck.push(card(color,type));
    }
  }
  for (let i=0;i<4;i++) {
    deck.push(card(null,"wild"));
    deck.push(card(null,"wildDraw4"));
  }
  return deck;
}

function shuffle(array) {
  for (let i=array.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [array[i],array[j]]=[array[j],array[i]];
  }
  return array;
}

module.exports = { createDeck, shuffle };