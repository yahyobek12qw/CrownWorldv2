import { POP, SITE } from '../config';
import type { Words } from './words';

/** Oynalar va xabarlarning inglizcha ro'yxatlari. Tuzilishi uz.ts bilan bir xil, izohlari ham o'sha yerda. */
export const TIER: Words['TIER'] = ['Beylik', 'Khanate', 'Sultanate', 'Empire'];
export const SIZE: Words['SIZE'] = { S: 'Small', M: 'Medium', L: 'Large' };
export const DIFF: Words['DIFF'] = [
  ['Squire', 'Easy', 'Rivals grow slower than you and rarely attack.'], ['Warrior', 'Normal', 'Rivals grow a little slower than you.'],
  ['Bey', 'Hard', 'Rivals grow as fast as you and attack more often.'], ['Sultan', 'Very hard', 'Rivals grow as fast as you and give you no peace.'],
];
export const TERRAIN: Words['TERRAIN'] = ['Sea', 'Grassland', 'Forest', 'Steppe', 'Desert', 'Swamp', 'Mountains', 'Snow', 'River'];
export const NOTE: Words['NOTE'] = {
  sea: 'This is water. Tap on land.',
  own: 'This land is already yours. Tap empty land or a neighbor.',
  pact: 'A pact is in force: you cannot attack right now.',
  noTroops: 'Not enough soldiers ready. Wait for your army to gather.',
  noWay: 'There is no way to get there.',
  boats: 'You can have at most 3 ships at sea at once.',
  poor: 'Not enough gold.',
  cityNear: 'Too close to another city.',
  cityLand: 'Cities are built on flat land inside your borders.',
  taken: 'This land is taken. Choose an empty spot.',
  noCoast: 'There is no way out to the sea.',
  cityBusy: 'This cannot be built right now.',
  vassals: 'You cannot have any more vassals.',
  postOwn: 'Guards can only be placed on your own land.',
  siteNear: 'Too close to a landmark. Choose a spot a little farther away.',
  siteStart: 'You cannot start right on a landmark. Choose a spot next to it.',
  postMax: 'You can have at most 8 guards. Recall one you no longer need.',
};
export const BUILD_TEXT: Words['BUILD_TEXT'] = {
  port: ['Port', 'Trade by sea: adds one trading ship'],
  market: ['Market', 'One more caravan on the road, and a bigger city'],
  walls: ['Walls', 'Holds out three times longer under siege'],
  bridge: ['Bridge', 'People settle across the river too: the city grows 30% bigger'],
};
const pct = (n: number): string => `${Math.round(n * 100)}%`;
export const SITE_TEXT: Words['SITE_TEXT'] = {
  wonder: ['Tower of Heaven', `everything +${pct(SITE.wonder)}`, `A wonder of the world: gold, room for people and recruitment +${pct(SITE.wonder)}.`],
  mine: ['Gold mine', `gold +${SITE.mine}/s`, `Brings ${SITE.mine} gold every second.`],
  ancient: ['Ancient city', `room for people +${pct(SITE.ancient)}`, `Your realm has room for ${pct(SITE.ancient)} more people.`],
  spring: ['Healing spring', `population growth +${pct(SITE.spring)}`, `Your population grows ${pct(SITE.spring)} faster.`],
  iron: ['Iron mine', `recruitment +${pct(SITE.iron)}`, `Soldiers gather ${pct(SITE.iron)} faster.`],
  marble: ['Marble quarry', `building costs −${pct(SITE.marble)}`, `Cities and buildings cost ${pct(SITE.marble)} less.`],
  caravan: ['Caravanserai', `trade +${pct(SITE.caravan)}`, `Caravans and ships bring ${pct(SITE.caravan)} more gold.`],
  fort: ['Ancient fortress', `defense +${pct(SITE.fort)}`, `Enemies take your land ${pct(SITE.fort)} slower and lose more soldiers.`],
  horses: ['Racehorse pasture', `attack speed +${pct(SITE.horses)}`, `Your attacks advance ${pct(SITE.horses)} faster.`],
};
export const BLOCK_TEXT: Words['BLOCK_TEXT'] = { small: 'Too small', noSea: 'Too far from sea', noRiver: 'No river', has: 'Built' };
export const OFFER_TEXT: Words['OFFER_TEXT'] = {
  peace: ['Peace', 'The war ends and everyone keeps the land they hold.'],
  pact: ['Non-aggression', 'Neither side attacks the other for 3 minutes.'],
  submit: ['Submission', 'They submit to you: 30% of their gold and part of their army are yours, and their wars follow yours.'],
  demand: ['Demand to submit', 'You submit to them: you pay 30% of your gold and they protect you. You can declare independence later.'],
};
export const OFFER_TERMS: Words['OFFER_TERMS'] = {
  peace: ['All attacks stop at once', 'Captured land stays with whoever holds it', 'Soldiers go home'],
  pact: ['Neither side can attack', 'Lasts 3 minutes, then ends on its own', 'Trade goes on'],
  submit: ['30% of their gold comes to you', 'They fight beside you in war', 'The war between you ends'],
  demand: ['30% of your gold goes to them', 'You join their wars', 'You keep your land'],
};
export const ASK_BLOCK: Words['ASK_BLOCK'] = {
  war: 'End the war first', peace: 'You are not at war', pact: 'A pact is in force', minor: 'Not with a minor beylik', lord: 'One of you is a vassal', full: '5 vassals at most',
};
export const HELP: Words['HELP'] = [
  ['Goal', 'The realm that holds 60% of the land wins. The land of vassals counts for their ruler, for you and for your rivals alike. The game warns you when a rival reaches 40% and 50%.'],
  ['Attack', 'Tap empty land or enemy land. Your soldiers advance along the border and take it tile by tile.'],
  ['Arrow', 'Drag from your border toward an enemy or empty land (on a phone, press and hold your land, then drag): your soldiers break through along the arrow. Drag from an army that is already fighting, or from the tip of its arrow, and it turns the new way. To cancel a new arrow, drag it back to your own land and let go. To move the map near a border, use the right mouse button.'],
  ['Recalling an army', 'Tap the × next to the number of your army or ship on the map, or "Recall" in the list, and the soldiers go home. You can also drag an arrow from a fighting army back to your own land. You keep the land you took, but to end the war you have to ask for peace.'],
  ['Share of soldiers', 'The red slider on the page sets what percentage of your ready soldiers goes out (or press 1–9 and 0).'],
  ['Army limit', `No realm can have an army larger than ${pct(POP.armyShare)} of its population, and that goes for your rivals too. Soldiers at the front count toward it, and every soldier who dies makes the population smaller. To have more soldiers, grow your population: take land and build cities. The size of a rival's army is shown in its window.`],
  ['Landmarks', 'The round marks on the map: gold mines, ancient cities and more. While a landmark is inside your borders, its bonus is always yours, with nothing to build. Lose the place and you lose the bonus. Your rivals fight for them too.'],
  ['City', 'Tap "City", then tap your own land. A city gives you room for more people and brings gold. Each new city costs more than the last, and your rivals pay the same prices. Tap a city to build a market, a port or walls.'],
  ['The tale', "One of four witnesses betrayed your father. Tap the chapter name at the bottom of the side page (on a phone, open the page first) to see the witnesses and the chronicle. Letters and choices change only the story: they don't affect soldiers, gold or land."],
  ['Reinforcing', 'Tap the same land again. The front moves faster toward the place you tapped last.'],
  ['Defense', 'The ready soldiers at home defend the whole border on their own. Send all of them out and your home is left unprotected. Both sides lose almost the same number of soldiers in battle, so the bigger army wins: if you are weaker, ask for peace. A rival that has taken part of your land will also stop and offer peace.'],
  ['Across the sea', 'Tap an island or a far shore and your soldiers will go there by ship.'],
  ['Realm window', 'Tap a realm you are at peace with, or right-click any realm (on a phone, press and hold).'],
  ['Guard', 'Tap "Guard", then tap your land near the border. The share of soldiers you have set will stand there and defend it. Tap the mark to reinforce or recall them.'],
  ['Warning', 'A rival gathers its army before it attacks: you will see a red mark and a countdown. Use that time to place a guard, offer a pact or build up strength. If you are strong enough, it will change its mind.'],
  ['Colors', 'Green (or the color you chose) is you, red is an enemy, orange is preparing to attack, blue is an ally, and pale is neutral. In the menu you can show every realm in its own color.'],
  ['Trade', 'Caravans and trading ships travel between cities on their own and bring back gold. A new city gets a road to your nearest city as soon as it is built, and every trade route makes a city grow faster. War stops them.'],
  ['Siege', 'A city cannot be taken until its walls fall. A small city turns to ruins when captured, but you can rebuild it.'],
  ['Vassals', 'Demand that a weaker realm submit: you get gold and soldiers without taking its land. That land counts toward your victory too.'],
  ['Terrain', 'Forests, swamps, mountains and rivers cost more to cross. The land around a city is strongly defended.'],
  ['Map', 'Drag to move, use the wheel to zoom. WASD works too. H shows your land, Space pauses the game, M turns the sound off.'],
];
export const PRIVACY: Words['PRIVACY'] = ['Privacy', 'How long the game is played and where people stop is counted without names, and that helps make the game better. Your name, your address and other websites are never tracked. If your browser asks sites not to track you, nothing is counted at all.'];
export const REFUSED: Words['REFUSED'] = { peace: 'Peace refused', pact: 'Pact refused', submit: 'Submission refused', demand: 'Refused to submit' };
export const FLEET_WHY: Words['FLEET_WHY'] = { noWay: 'No way by sea', noCoast: 'Not on the coast', boats: 'Ships are busy', noTroops: 'Not enough soldiers', pact: 'A pact is in force' };
export const ASK_TERMS: Words['ASK_TERMS'] = {
  demand: ['They give you 30% of their gold', 'They stand beside you in your wars', 'They keep their land, and it counts toward your victory'],
  submit: ['You give 30% of your gold', 'They protect you', 'You can declare independence later'],
};
