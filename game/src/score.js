// score.js — ends, hammer, and counting stones in the house.
'use strict';

const SHEET = {
  left: 250, right: 610, top: 36, bottom: 684,
  houseX: 430, houseY: 168, houseR: 112,
  hackX: 430, hackY: 612, hogY: 318, teeY: 168, backY: 56,
  stoneR: 15, stonesPerEnd: 6, endsInMatch: 4,
};
const TEAMS = [
  { id: 0, name: 'You', color: '#b03a2e', dark: '#7e281e', handle: '#8c2f24' },
  { id: 1, name: 'Rival', color: '#c99a2c', dark: '#8f6d18', handle: '#a37f20' },
];

function stoneDistanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y - SHEET.houseY);
}
function stoneInHouse(stone) {
  return stone.live && stoneDistanceToButton(stone) <= SHEET.houseR + SHEET.stoneR;
}

// Returns {team, points} for the stones currently live, or a blank end.
function countEnd(stones) {
  const inHouse = stones.filter(stoneInHouse)
    .sort((a, b) => stoneDistanceToButton(a) - stoneDistanceToButton(b));
  if (!inHouse.length) return { team: -1, points: 0, shot: null };
  const scoringTeam = inHouse[0].team;
  let points = 0;
  for (const s of inHouse) {
    if (s.team !== scoringTeam) break;
    points++;
  }
  return { team: scoringTeam, points, shot: inHouse[0] };
}

// Who throws first next end: the scoring side loses the hammer,
// a blank end keeps the hammer where it is.
function nextHammer(currentHammer, endResult) {
  if (endResult.team === -1) return currentHammer;
  return 1 - endResult.team;
}

function matchWinner(totals) {
  if (totals[0] === totals[1]) return -1;
  return totals[0] > totals[1] ? 0 : 1;
}
