import type { Pack } from './tell';

/**
 * Qissaning inglizcha matni. Tuzilishi text.ts bilan bir xil, izohlari ham o'sha yerda.
 * Qo'shimcha o'rinbosarlar: {he}, {him}, {his} gapirilayotgan hukmdorning jinsiga qarab chiqadi.
 */

export const TEMPER_NAME: Pack['TEMPER_NAME'] = { fierce: 'Hot-tempered', proud: 'Proud', sly: 'Cunning', calm: 'Steady', kind: 'Kindhearted', wise: 'Wise' };
export const GEMS: Pack['GEMS'] = [['ruby', '#c8323c'], ['emerald', '#2f9e58'], ['turquoise', '#2fa9b5'], ['spinel', '#c2559a'], ['amber', '#d99a2b'], ['diamond', '#d8e4ee'], ['lapis', '#3658b8'], ['pearl', '#e8dcc6']];

export const FALLS: Pack['FALLS'] = [
  { night: 'One night the enemy reached the walls of {seat}. The gate was not broken: someone opened it from within.', four: 'Four people held the key to the gate', crime: 'opened the gate to the enemy' },
  { night: 'At a great feast your father raised his cup and never sat down again. There was poison in it.', four: 'Four people sat beside him at that table', crime: 'poisoned the cup' },
  { night: 'At midnight the palace of {seat} caught fire on all four sides at once. Your father was still inside.', four: 'Four people had entered the palace that night', crime: 'had the palace set on fire' },
  { night: 'Your father rode out to hunt and never came back. An ambush was waiting on his path.', four: 'Only four people knew which path he would take', crime: 'told the enemy which path he would take' },
  { night: 'Your father trusted a letter of peace and set out unarmed. The letter was a forgery.', four: 'The letter had passed through the hands of four people', crime: 'forged the letter' },
];
export const INTRO: Pack['INTRO'] = {
  open: 'Your father, Sultan {old}, sat on the throne of {seat} for thirty years.',
  break: 'By the next day the sultanate had fallen apart, and the crown had broken into five pieces.',
  four: '{four}. Each of them took a piece of the crown. One of them is the traitor.',
  you: "You are left with the fifth piece, a small beylik called {me}, and your father's name.",
  goal: 'The old law says: whoever unites 60% of the land becomes the new sultan.',
};
export const END_OF_ERA: Pack['END_OF_ERA'] = "So ended your father's sultanate, and so began your own story.";

export const ROLES: Pack['ROLES'] = {
  amaki: {
    label: 'your uncle', sex: 'm', age: 'old',
    hello: "So you are alive, child. Your father and I had the same mother, but there was only one throne. Stay out of my way and I won't touch you.",
    alibi: 'Your uncle {r} lay wounded that day and could not even stand. Three healers can vouch for it.',
    why: 'The throne was mine by right. Your father tore it from me twenty years ago. I only took back what was my own.',
    fallen: "I did not sell your father, child. That day I thought only of saving my own skin. That is my whole guilt.",
    attacks: "One crown is enough for a family, child. I'll be the one wearing it.",
    attacked: "You raise your hand against your father's blood? Very well. You started this.",
    kneels: 'I have grown old, child. Take the piece. You look so much like your father.',
  },
  aka: {
    label: 'your older brother', sex: 'm', age: 'adult',
    hello: "You made it out alive. I was the firstborn, and I'll be asking for the inheritance too. Get back on your feet first, then we'll talk.",
    alibi: 'That day your brother {r} carried you out on his shoulders. He is the very one who saved you.',
    why: 'Father chose you, not me. I read the will with my own eyes. From that day on I had no father.',
    fallen: 'I fought because I was afraid, not for the throne. I am so tired of being afraid of everyone.',
    attacks: 'Forgive me. One throne will not hold the two of us.',
    attacked: "I was the one who taught you to hold a sword. Let's see how much you remember.",
    kneels: "You win. Father chose well after all. I'll bring you the piece myself.",
  },
  opa: {
    label: 'your older sister', sex: 'f', age: 'adult',
    hello: 'They told me you were dead. I never believed it. I sit on a throne now too, remember that. If we are to be neighbors, let us be good ones.',
    alibi: 'That day your sister {r} hid the children in the cellar. Twelve children lived, and every one of them is a witness.',
    why: 'Father meant to marry me off to his enemy. Nobody asked if I was willing. So I asked nobody either.',
    fallen: 'I was keeping the piece for you. You only had to come and get it yourself. And you came.',
    attacks: 'I love you. But I have a people too, and they are asking for bread. I am taking your land.',
    attacked: 'You sent soldiers against your own sister? I am glad Father did not live to see it.',
    kneels: 'Enough. I am tired of war. It turns out I am better off standing beside you.',
  },
  vazir: {
    label: "your father's vizier", sex: 'm', age: 'old',
    hello: "I am glad you are alive. For thirty years I was the one who pressed your father's seal, and I know how to run a state better than you do. Write if you need advice.",
    alibi: 'Vizier {r} did not leave the seal of state until dawn. The guards have sworn to it.',
    why: 'I ran the state for thirty years, and the crown sat on his head. An injustice like that had to end one day.',
    fallen: 'I hand you the seal. All I wanted was to keep the state from falling. I could not manage it.',
    attacks: 'I have done the sums: you are weak right now. This is not hatred, only arithmetic.',
    attacked: 'I would have told you in advance that war with me is a mistake. You did not ask.',
    kneels: 'The balance of power is clear. I will serve you as I served your father.',
  },
  lashkarboshi: {
    label: "your father's general", sex: 'm', age: 'adult',
    hello: 'I stood beside your father in seventeen battles. You have not yet seen one. Become a soldier first, and a ruler after.',
    alibi: 'General {r} was at the border that day and arrived only at dawn. The whole army is his witness.',
    why: 'I won those seventeen battles, and the songs were all about him. A soldier is human too. It hurts.',
    fallen: 'I wake every night because I could not protect your father. Take my sword, it is yours.',
    attacks: 'Forgive me or do not. A soldier who stands still goes to rust.',
    attacked: "Now you look like your father's child. Come on, then.",
    kneels: 'I swore an oath to your father. Now that oath is yours.',
  },
  ustoz: {
    label: 'your old teacher', sex: 'm', age: 'old',
    hello: 'My pupil, do you remember your lessons? The first was this: see much, say little. Everyone around you is talking. Watch them.',
    alibi: 'That night your teacher {r} was copying a book in the library, with his pupils at his side.',
    why: 'I taught your father justice, and he chose war. I had to stop my own pupil. Now you are on the same road.',
    fallen: 'The pupil has surpassed the teacher. What greater joy is there? Only do not forget mercy.',
    attacks: 'This is your last lesson: never trust anyone completely. Not even me.',
    attacked: 'So you closed the book and picked up the sword? Very well, the exam has begun.',
    kneels: 'I taught you your letters, and you taught me defeat. We are even.',
  },
  tabib: {
    label: 'the court healer', sex: 'f', age: 'old',
    hello: 'Mine were the first hands that held you when you were born. Now I have a people of my own. Do not fall ill, and remember: war is the worst illness of all.',
    alibi: 'That night the healer {r} was with a patient at the edge of the city. A child was born, and the mother is her witness.',
    why: 'He sent my only son to war and could not even remember his name. And every day I was the one taking his pulse.',
    fallen: 'These hands have healed a thousand people. I did not reach your father in time. I cannot forgive myself.',
    attacks: 'Some wounds have to be cut. Forgive me, this time the wound is you.',
    attacked: 'I thought you would come asking for medicine. You came with soldiers.',
    kneels: 'As long as my people live, that is enough for me. I submit to you.',
  },
  xazinachi: {
    label: 'the court treasurer', sex: 'm', age: 'adult',
    hello: 'I knew every coin your father owned. You have very few of them now. Trade. War is expensive.',
    alibi: 'Treasurer {r} was found that day tied up at the door of the treasury. The marks are still on his wrists.',
    why: 'The treasury was empty. By the next day everyone would have known, and my head would have rolled. I simply acted a day earlier.',
    fallen: 'I wrote everything down, not one coin is missing. My books are clean, and so is my conscience.',
    attacks: 'I have worked out the price of your land. Taking it is cheaper than buying it.',
    attacked: 'Do you know how much this war will cost you? I do.',
    kneels: 'Agreed. I will pay the tribute on time. That much you can trust.',
  },
  ogay: {
    label: 'your stepmother', sex: 'f', age: 'adult',
    hello: 'You never once called me mother. So be it. But we both lost your father. I have children too, and I will protect them.',
    alibi: 'It turns out your stepmother {r} had written your father a warning. The letter never reached him.',
    why: 'I wanted to see my own child on the throne. But everyone loved you. There is nothing a mother would not do.',
    fallen: 'You have every right to hate me. But I loved your father too. Nobody ever believed it.',
    attacks: 'My children need land. A mother has no other choice.',
    attacked: 'We broke bread at the same table. You have forgotten even that.',
    kneels: 'Do not touch my children, I ask for nothing else. I submit to you.',
  },
  dost: {
    label: 'your childhood friend', sex: null, age: 'young',
    hello: "You're alive! Remember the palace garden, and our wooden swords? Now we both have real ones. Strange.",
    alibi: 'Your friend {r} spent that day running from street to street, looking for you. Hundreds of people saw it.',
    why: "They promised me a city. I was young, and I believed them. Nobody told me they'd kill you too.",
    fallen: 'You won again. You always did, even with wooden swords.',
    attacks: 'We were friends, I know. But it turns out a ruler has no friends.',
    attacked: "I didn't expect this from you. I really didn't.",
    kneels: "Submitting to you isn't hard. You were always the king in our garden games.",
  },
};
export const SOFT: Pack['SOFT'] = {
  amaki: {
    hello: 'Child, you are alive, and I am glad of it. Your father and I had the same mother. I will leave you in peace, and I ask you to do the same.',
    why: 'The throne was mine by right. Your father took it from me twenty years ago. For twenty years I kept silent, and in the end I could not bear it.',
    fallen: 'I did not sell your father, child. That day I thought only of saving my own skin. That is my whole guilt.',
    attacks: 'Forgive me, child. One crown is enough for a family, and it has to be mine.',
    attacked: "You raise your hand against your father's blood? Very well. You started this yourself.",
    kneels: 'I have grown old, child. Please take the piece. You look so much like your father.',
  },
  aka: {
    hello: 'Thank heaven, you made it out alive. We can speak of the inheritance later. Get back on your feet first. I am in no hurry.',
    why: 'Father chose you, not me. I read the will with my own eyes. I did not sleep that night, and by morning it was too late.',
    fallen: 'I fought because I was afraid, not for the throne. I am so tired of being afraid of everyone.',
    attacks: 'Forgive me. There is no room for both of us on one throne.',
    attacked: 'I taught you to hold a sword when you were little. Let us see if you still remember.',
    kneels: 'You have won. Father chose well after all. I will bring you the piece myself.',
  },
  opa: {
    hello: 'They told me you were dead, and I never believed it. Every day I watched the road for you. Now we are neighbors. Let us be good ones.',
    why: 'Father meant to marry me off to his enemy. Nobody asked if I was willing. So I asked nobody either.',
    fallen: 'I was keeping the piece for you. You only had to come and get it yourself. And you came.',
    attacks: 'I love you. But I have a people too, and they are asking for bread. Forgive me.',
    attacked: 'You sent soldiers against your own sister? I am glad Father did not live to see it.',
    kneels: 'Enough. I am tired of war. It turns out I am better off standing beside you.',
  },
  ogay: {
    hello: 'You never once called me mother. That is all right. But we both lost your father. There is a place for you at my table.',
    why: 'I wanted to see my own child on the throne. But everyone loved you. There is nothing a mother would not do.',
    fallen: 'You have every right to hate me. But I loved your father too. Nobody ever believed it.',
    attacks: 'My children need land. A mother has no other choice. Forgive me.',
    attacked: 'We broke bread at the same table. You have forgotten even that.',
    kneels: 'Please do not touch my children, I ask for nothing else. I submit to you.',
  },
  dost: {
    hello: "You're alive! Remember the palace garden, and our wooden swords? I suppose we must be formal now. The throne demands it.",
    why: "They promised me a city. I was young, and I believed them. Nobody told me they'd kill you too.",
    fallen: 'You won again. You always did, even with wooden swords.',
    attacks: 'We were friends, I know. But it turns out a ruler has no friends.',
    attacked: "I didn't expect this from you. I really didn't.",
    kneels: "Submitting to you isn't hard. You were always the king in our garden games.",
  },
};

export const BLAME: Pack['BLAME'] = [
  'Know this: I suspect {x}.',
  '{x} was the first to vanish that day. Draw your own conclusions.',
  'Look into the eyes of {x}. An innocent person does not look at you like that.',
];
export const BLAME_S: Pack['BLAME_S'] = [
  'You should know that I suspect {x}.',
  '{x} was the first to vanish that day. I leave the conclusion to you.',
  'Look closely into the eyes of {x}. An innocent person does not look at you like that.',
];
export const VOUCH: Pack['VOUCH'] = ['But {x} is innocent, I will vouch for that.', 'There is no need to suspect {x}, I know what I saw with my own eyes.'];

export const SOURCE: Pack['SOURCE'] = {
  tier: 'Hearing that you now rule a khanate, an old palace guard came to find you.',
  city: "In the archive of the captured city there was a letter from your father's time.",
  shard: 'A letter was hidden in the cloth wrapped around the piece of the crown.',
  realm: "Your father's diary turned up at a bookseller's stall in the bazaar.",
  old: 'An old caravan leader has finally told what he saw that day.',
};
export const REVEAL: Pack['REVEAL'] = {
  title: "The Traitor's Name",
  letter: 'A letter left behind',
  clue: 'Three witnesses are cleared, and one name remains: {who}. This is the one who betrayed your father and {crime}.',
  guess: 'You were right. {Who} turned pale when confronted. This is the one who betrayed your father and {crime}.',
  confess: '{Who} confessed at last to being the one who {crime}.',
  dead: 'The evidence points to one name: {who}. This was the one who {crime}. Fate brought {him} down before you could.',
};
export const WRONG: Pack['WRONG'] = {
  sen: 'You accuse me? I will not forget those words.',
  siz: 'You accused me. You were mistaken, but words cannot be taken back.',
  foot: 'The accusation was wrong. From now on we rely on evidence alone.',
};
export const WORD: Pack['WORD'] = { blame: 'Accuses {who}', vouch: 'Vouches for {who}', pure: '{Who} is not the traitor' };

export const CHAPTERS: Pack['CHAPTERS'] = [
  ['', ''],
  ['A Small Beylik', 'For now nobody takes you seriously. That is good: grow in peace.'],
  ['Four Witnesses', 'They call you a khanate now. It is time to win your first piece of the crown.'],
  ["The Traitor's Name", 'The piece is in your hands. But we still do not know who sold your father.'],
  ['The Reckoning', 'The traitor has a name. Revenge or forgiveness: that is for you to decide.'],
  ['The Whole Crown', 'The old score is settled. Now gather the remaining pieces of the crown.'],
  ['A New Sultanate', 'The crown is whole. It only needs a sultanate to match. Remember the law: 60% of the land.'],
];
export const CHAPTER: Pack['CHAPTER'] = 'Chapter {k}. {title}';
export const CHAPTER2_SMALL = 'Your land is still small, but all four witnesses have had their say. It is time to win your first piece of the crown.';
export const GOAL1_SLOW = 'Grow your land to 2%, or wait for the four witnesses to speak';
export const GOALS: Pack['GOALS'] = {
  1: 'Grow your land to 2%',
  2: 'Defeat or subdue {n}',
  3: 'Take a city or a crown piece to find a clue',
  4: 'Defeat or subdue {n}',
  5: 'Pieces left: {list}',
  6: 'Unite 60% of the land',
};

export const CHOICES: Pack['CHOICES'] = {
  judge: { picks: ['Forgive', 'Exile'], def: 1 },
  avenge: { picks: ['Forgive', 'Throw in the dungeon', 'Take revenge'], def: 1 },
  child: { picks: ['Raise at the palace', 'Send to relatives'], def: 1 },
  name: { picks: ['The Just', 'The Mighty', 'The Wise'], def: 0 },
  deal: { picks: ['Take the piece, keep quiet', 'Refuse'], def: 1 },
};
export const JUDGE: Pack['JUDGE'] = '{Who} stands before your throne: “{say}”';
export const AVENGE: Pack['AVENGE'] = '{Who} is in chains. The one who sold your father now awaits your judgment: “{say}”';
export const TRAITOR_FALLEN: Pack['TRAITOR_FALLEN'] = 'I regret nothing. I am only tired.';
export const CHILD: Pack['CHILD'] = "The fortress of {n} has fallen. In the ruins they found the bey's orphaned child, holding a broken sword. What shall we do?";
export const NAME: Pack['NAME'] = 'I have opened a new page of the chronicle. How should the future remember you?';
export const DEAL: Pack['DEAL'] = {
  sen: 'Never speak of my secret in public again, and my piece of the crown is yours. No war, no blood. Think about it.',
  siz: 'Please do not speak of my secret in public again, and my piece of the crown is yours. No war, no blood. Do think it over.',
};

export const RESULT: Pack['RESULT'] = {
  judge: ['{Who} was forgiven and stayed at your palace as an adviser.', '{Who} was sent into exile and left without looking back.'],
  avenge: ['The traitor was forgiven. A long silence fell over the palace.', 'The traitor was thrown in the dungeon. The key was cast into the river.', 'Your father has been avenged.'],
  child: ["The bey's orphaned child will grow up at your palace.", "The bey's orphaned child was sent to live with relatives."],
  name: ['The chronicler wrote you down as “The Just”.', 'The chronicler wrote you down as “The Mighty”.', 'The chronicler wrote you down as “The Wise”.'],
  deal: ['You made a deal with the traitor: the piece is yours, and so is the secret.', "You refused the traitor's offer."],
};
export const FATE: Pack['FATE'] = {
  judge: ['forgiven', 'in exile'],
  avenge: ['forgiven', 'in the dungeon', 'avenged'],
  gone: 'realm has fallen', vassal: 'submits to you',
};
export const GROWN: Pack['GROWN'] = [
  ["Do you remember the bey's child? Today the broken sword was melted down and made into a ring for you.", "The bey's child, raised at your palace, has written a first poem. It is about you, and a little frightening."],
  ["The bey's child has grown up in the distant mountains, and sent you bread and salt: “For letting me live”.", "In the mountains the bey's child has made up a song: “My castle fell, but they let me go”. Now everyone is singing it."],
];
export const RUMOR: Pack['RUMOR'] = {
  pardon: 'I hear you forgave a defeated rival. So losing to you is not quite so frightening after all.',
  avenge: 'I hear you took your revenge. From today my envoys will speak to you in quieter voices.',
  forgive: 'You forgave the one who sold your father. Greatness or weakness? I cannot tell.',
  deal: 'People say you made a deal with the traitor. I did not believe it. Was I right?',
};

export const LINES: Pack['LINES'] = {
  fierce: {
    hello: ['You have come close to my border. My sword is bored in its sheath, just so you know.', 'So you are the one they call {me}? You are smaller than I thought.'],
    plot: ["My horses are saddled. You won't wait long!", "Don't sleep tonight. I'm coming!"],
    war: ['Talk is over. Now the sword will speak!', "I'll take your land, and your name with it!"],
    warned: ['At last! I have been waiting for this.', 'You woke me up. Now blame yourself.'],
    peace: ['You fought well. My sword is back in its sheath.', "Fine, that's enough for today. Tomorrow, we'll see."],
    noPeace: ["Peace? I'm only just warming up!", 'No. This war ends under your walls.'],
    pact: ['You have my word. My word is sharper than my sword.'],
    noPact: ["I don't trust paper. I trust strength."],
    lostTown: ["You'll pay for {city} in blood!", "I'll take {city} back. Remember that!"],
    tookTown: ['{city} is mine now. Which one is next?'],
    kneel: ['There is no shame in bowing to the strong. You are strong.'],
    lord: ['Good choice. Now you ride to war with me.'],
    rebel: ['I broke the chain! Now we talk as equals.'],
    noKneel: ['You want me to bow? Come and bend my neck yourself!'],
    dead: ['I fell standing. That is enough.'],
    askPeace: ['Enough. We both have plenty of wounds.'],
    askPact: ["Watch my back, and I'll watch yours."],
    askSubmit: ["I give you my sword. I wouldn't give it to anyone else."],
    askDemand: ['Kneel, and you live.'],
    warm: ["I won't touch you. Fighting side by side with you would never be dull."],
    cold: ['My wound has healed, but I remember it.', 'My advice: stay out of my sight.'],
    idle: ["My soldiers are bored. I'll find them some work soon.", 'I hunted a bear today. It was stubborn, like you.'],
  },
  proud: {
    hello: ['You may thank me for writing to you first.', 'My ancestors ruled for seven hundred years. How many days old is your {me}?'],
    plot: ['My banner would look better on your land. You will see it soon.', 'My army is ready for the road. Expect guests.'],
    war: ['Even having war declared on you by me is an honor.', 'Some tiny state is spoiling my map. I shall correct it.'],
    warned: ['On me? You? Interesting.', 'Courage or foolishness? History will tell.'],
    peace: ['I shall have it written down as mercy.', 'I have signed the peace. My signature is beautiful, keep it safe.'],
    noPeace: ['I end a war on the day I choose.', 'You do not even know how to ask for peace. Try again.'],
    pact: ['My word is worth more than gold. See that yours is too.'],
    noPact: ['I only sign treaties with equals.'],
    lostTown: ['You took {city}? Do not touch my statue there.', '{city} was mine, and it will be mine again.'],
    tookTown: ['The people of {city} greeted me with flowers. Almost.'],
    kneel: ['I have bowed. But my crown stays on my head, agreed?'],
    lord: ['At last, the world is as it should be.'],
    rebel: ["I was not born to live in someone else's shadow."],
    noKneel: ['Never write me such a letter again. We laughed all the way through it.'],
    dead: ['Have them spell my name right in the histories. Please.'],
    askPeace: ['This war does not suit me. Let us end it.'],
    askPact: ['I promise not to touch you. That is a great gift.'],
    askSubmit: ['If there must be one person in the world above me, let it be you.'],
    askDemand: ['To submit to me is an honor. Do not think too long.'],
    warm: ['I admit it: you are not a bad ruler. Tell no one.'],
    cold: ['Your envoys are waiting at my door. Let them wait.', 'I have not forgotten your insult. I forget nothing.'],
    idle: ['I am building a new palace. Three times bigger than yours.', 'My painter has finished my portrait. Shall I send you a copy?'],
  },
  sly: {
    hello: ['Hello, neighbor. I am a friend. Everyone says that, but I actually mean it.', 'I know a great deal about you. You know nothing about me. Let us keep it that way.'],
    plot: ['Those soldiers on your border? Just out for a stroll.', 'Do not worry. No, actually, do worry.'],
    war: ['Nothing personal. You are just very conveniently placed.', 'Friends yesterday, enemies today. Tomorrow, who knows.'],
    warned: ['I expected this. To be honest, I even knew the date.', 'A bad choice. A useful one for me, though.'],
    peace: ['Peace! I was always in favor of it. I have witnesses.', 'Agreed. Did you read the terms? Yes, I am joking.'],
    noPeace: ['Now? Just when I am starting to win?', 'I will think about it. I have thought about it: no.'],
    pact: ['Signed. And look, my fingers were not even crossed.'],
    noPact: ['Treaties make me nervous. Ask again later.'],
    lostTown: ['The storehouse of {city} was empty, by the way. We took out the last sack yesterday.', 'You took {city}? Exactly what I wanted. Almost.'],
    tookTown: ['The gate of {city} was open, so we walked in. You really should lock it.'],
    kneel: ['I make it a habit never to stay on the losing side. We are with you now.'],
    lord: ['A fine choice. I will explain the small print later.'],
    rebel: ['You did not read the small print in our treaty. I am free.'],
    noKneel: ['An interesting offer. No, but interesting.'],
    dead: ['I planned for this too... No, I did not plan for this.'],
    askPeace: ['This war is getting expensive for both of us. Especially for me.'],
    askPact: ['If we leave each other alone, we will have time for the others. You follow?'],
    askSubmit: ['You are strong, I am useful. A good match.'],
    askDemand: ['Submit to me, and everyone will respect you. Almost everyone.'],
    warm: ['A word of advice: watch your back too. Not because of me, because of the others.'],
    cold: ['Most people lose my trust once. You managed it twice.', 'I am smiling. That is not a good sign.'],
    idle: ['There is a rumor about you in the bazaar. I did not start it. Not all of it.', 'When will you make your move in our chess game? I have been waiting for three months.'],
  },
  calm: {
    hello: ['Greetings. I hope we will be peaceful neighbors.', 'Your land has grown. I have noticed.'],
    plot: ['My soldiers are at the border. You know why.', 'The decision is made. Prepare yourself.'],
    war: ['War. There was no other way left.', 'I thought for a long time. The answer was still war.'],
    warned: ['Understood.', 'You were hasty. We could have talked until winter.'],
    peace: ['Peace. Good.', 'We were right to stop.'],
    noPeace: ['Not now.', 'No. The work is not finished.'],
    pact: ['Agreed. I keep my word.'],
    noPact: ['I see no reason for it yet.'],
    lostTown: ['We have lost {city}. I have made a note of it.', 'You hold {city}. For now.'],
    tookTown: ['{city} is ours now. We will not harm its people.'],
    kneel: ['I submit. All I ask is that my people live.'],
    lord: ['Good. I expect the tribute on time.'],
    rebel: ['My debt is paid. Now I go my own way.'],
    noKneel: ['No.'],
    dead: ['Everything passes. This too.'],
    askPeace: ['We have lost enough people. Let us stop.'],
    askPact: ['Let our border be quiet. That is my only condition.'],
    askSubmit: ['My people are tired. We ask for your protection.'],
    askDemand: ['Submit. Then everyone lives.'],
    warm: ['You are an easy neighbor. That is rare.'],
    cold: ['I do not trust you. I simply thought I should say so.'],
    idle: ['The harvest is good this year. That is news enough.', 'It snowed today. Everyone is quiet. I like it.'],
  },
  kind: {
    hello: ['Peace be upon you, neighbor! We should get to know each other over a cup of tea.', 'A new neighbor! I sent you a basket of pomegranates. Did it arrive?'],
    plot: ['I am sorry, but my advisers talked me into it. Be ready.', 'I did not want to do this. I only wanted to warn you.'],
    war: ['I am so sorry. My people need land, and yours is the only place.', 'I cannot sleep at night for starting this war.'],
    warned: ['Why? I sent you pomegranates...', 'What will we tell our children now?'],
    peace: ['Thank God! My whole city is out in the streets today.', 'Peace! The tea is ready, do come.'],
    noPeace: ['I wish I could, but my people have not forgiven yet.', 'Not now. There are many wounded, and much grief.'],
    pact: ['Give me your hand. There is nothing better than this.'],
    noPact: ['Forgive me, I have already given my word to another.'],
    lostTown: ['Please be gentle with the people of {city}. They are good people.', 'Do water the gardens of {city}. The apricots were in bloom.'],
    tookTown: ['We gave bread to the people of {city}. Do not worry about them.'],
    kneel: ['I trust you. Take care of my people.'],
    lord: ['I will protect you like my own family.'],
    rebel: ['I am not angry with you. My people only wanted to live free.'],
    noKneel: ['No, but please do not be offended. Come for tea anyway.'],
    dead: ['Look after my garden. That is all I ask.'],
    askPeace: ['Please, let us stop. Mothers are waiting.'],
    askPact: ['Come, let us give our word never to harm each other.'],
    askSubmit: ['I am afraid of being left alone. With you, I will be all right.'],
    askDemand: ['Join us. It will not be hard on anyone, I promise.'],
    warm: ['The children from your caravans put on a puppet show in our city. Everyone laughed!', 'I sent you more pomegranates. They are sweet this year.'],
    cold: ['I am trying to forgive you. It is hard.'],
    idle: ['My grandchild took a first step! I just had to tell someone.', 'I met a craftsman from your land in the bazaar today. Such golden hands.'],
  },
  wise: {
    hello: ['A new neighbor is like a new book: you never know until you open it.', 'I knew your father. He too would sit gazing at the map for hours, just like you.'],
    plot: ['It is not the stars but the numbers that say it: I will attack you.', 'I have gathered my soldiers. You can see it, so you still have time.'],
    war: ['History repeats itself. This time with you.', "A strong neighbor is tomorrow's enemy. Today you are still small."],
    warned: ['The first move is yours. The last one, we shall see.', 'Starting a war is easy. It takes someone to finish it.'],
    peace: ['A bad peace is better than a good war. This one is a good peace.', 'I am going back to writing my book. You should rest too.'],
    noPeace: ['There is a time for peace. It has not come yet.', 'Your question is right, but you asked it too early.'],
    pact: ['A treaty is cheaper than a wall, and stronger.'],
    noPact: ['We will sign one on the day we both need it.'],
    lostTown: ['Do not burn the library of {city}. I can forgive the rest.', 'You took {city}. Holding it is harder than taking it.'],
    tookTown: ['We opened a school in {city}. Your children are welcome too.'],
    kneel: ['A tree bends, and so it does not break. I submit to you.'],
    lord: ['Learn to listen, not to command. I will listen.'],
    rebel: ['One day every shadow parts from its owner. Today is that day.'],
    noKneel: ['Asking is free. So is the answer: no.'],
    dead: ['Take care of my books. I am inside them.'],
    askPeace: ['Where there is no winner, stopping is a victory too.'],
    askPact: ['The quietest border is one that both sides fear. Come, let us write it down.'],
    askSubmit: ['Your age has come. Let me be the first to see it.'],
    askDemand: ['Bow, and you will remain in history. Otherwise, only in ruins.'],
    warm: ['I sent you a book. Look at page 40, it is about you.'],
    cold: ['I am not angry with you. I only know you better now.'],
    idle: ['I did the calculations today: the world is round. So we are all neighbors.', 'The most dangerous question: “Shall I take just a little more land?”'],
  },
};

export const NEWS: Pack['NEWS'] = {
  dead: '{Who} is defeated: {by} has conquered {n}, and the piece of the crown is there now too.',
  deadLog: '{n} has fallen. Its ruler was {who}.',
  gone: '{Who} took the secret to the grave.',
  shard: 'The {gem} piece of the crown is yours now. Collected: {k}/{all}.',
  shardLog: 'The {gem} piece of the crown was won ({k}/{all}).',
  lost: 'The {gem} piece of the crown was lost.',
  whole: 'The five pieces of the crown are together again. The jeweler joined them in one night and took no payment.',
  rise: 'The people have not forgotten you. At night fires were lit across your old land, and by morning your banner stood in the marketplace again.',
  leagueLog: '{crew} united against you.',
  betrayLog: 'You broke your pact with {who}.',
  riseLog: 'Your old land rose up, and your realm was restored.',
  betrayal: 'A friend yesterday, at your border with soldiers today.',
  oath: 'You fought for years, and today you sit at one table. The soldiers wept to see it.',
  hello: 'I was the chronicler at the court of {old}, and now I am yours. I have found the four witnesses. The nearest is {who}, ruler of {n}. You will find them all in “The tale”.',
  resume: 'I have read the history of your land. We still do not know who sold your father. The names of the four witnesses are in “The tale”.',
};
export const LOG: Pack['LOG'] = {
  feud: 'War broke out between {who} and {foe}.',
  warned: 'You went to war with {who}.',
  war: '{Who} declared war on you.',
  peace: 'You made peace with {who}.',
  kneel: '{Who} submitted to you.',
  lord: 'You submitted to the rule of {who}.',
  bent: '{Who} submitted to {by}.',
  rebel: '{Who} rose up against you.',
  innocent: 'So this one is not the traitor.',
  wrong: 'You were wrong about {who}.',
  chapter: 'Chapter {k} began: {title}.',
  win: 'You were proclaimed the new sultan.',
  lose: 'Your realm passed into history.',
};

export const END: Pack['END'] = {
  win: 'After {years}, the shattered sultanate stands under one banner again.',
  crown: "The five pieces were forged into a new crown. It came out heavier than your father's.",
  crownPart: 'The crown still lacks {k} of its stones. The people saw it, but nobody said a word.',
  traitor: {
    none: 'Who sold your father remains a mystery. Some nights that question still wakes you.',
    pardon: '{r}, who sold your father, swept his grave until the end of {his} days.',
    jail: '{r}, who sold your father, sits in the dungeon. Your banner can be seen from {his} window.',
    avenge: 'Your father has been avenged, but his place is still empty.',
    vassal: '{r}, who sold your father, now bows before you.',
    gone: '{r}, who sold your father, has already fallen. Fate passed that sentence, not you.',
    free: '{r}, who sold your father, still sits on {his} own throne. This story is not over.',
  },
  deal: 'Only the chronicler knows of your deal with the traitor. He did not write it down.',
  child: ["The bey's orphaned child is now the first adviser at your palace.", "On the day you put on the crown, the bey's orphaned child sang in the bazaar."],
  advisor: 'Forgiven, {r} became the most loyal servant of the new sultanate.',
  differ: 'The chronicler wrote you down as “{a}”. But the people call you “{b}”.',
  only: 'The people called you “{b}”.',
  lose: 'Here a story of {years} came to an end.',
  loseShard: 'Someone smuggled your piece of the crown away.',
  loseHope: 'The chronicler left the last page blank. Perhaps someone else will fill it.',
};
export const DEED: Pack['DEED'] = { pardon: 'The Merciful', avenge: 'The Avenger', wars: 'The Conqueror', cities: 'The Builder', vassals: 'The Peacemaker', guess: 'The Shrewd', def: 'The Uniter' };
export const SAID: Pack['SAID'] = ['The Just', 'The Mighty', 'The Wise'];
export const YEARS: Pack['YEARS'] = ['1 year', '{k} years'];
