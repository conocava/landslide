/* ============================================================
   LANDSLIDE — data: platforms, blocs, seats, incidents
   ============================================================ */

const AXES = ['econ', 'climate', 'social', 'immig', 'world'];

const AXIS_META = {
  econ:    { name: 'Economy',    lo: 'Redistribute', hi: 'Free markets' },
  climate: { name: 'Climate',    lo: 'Growth first', hi: 'Green transition' },
  social:  { name: 'Society',    lo: 'Tradition & order', hi: 'Progressive rights' },
  immig:   { name: 'Borders',    lo: 'Tighter controls', hi: 'Open & welcoming' },
  world:   { name: 'The world',  lo: 'Go it alone', hi: 'Global alliance' }
};

/* base = the bloc's vote at the last election (you / granger / vale / other) */
const BLOCS = [
  { id: 'youth', name: 'Young Renters', short: 'Youth', weight: .17, turnout: .68, colour: '#3ad9c0',
    base: { you: .30, granger: .16, vale: .38, other: .16 },
    ideal: { econ: -1.5, climate: 2, social: 2, immig: 1.5, world: 1.5 },
    sal:   { econ: .8,  climate: 1.4, social: 1.2, immig: .5, world: .6 },
    note: 'Skint, online, furious about rent.' },
  { id: 'heartland', name: 'Foundry Workers', short: 'Heartland', weight: .22, turnout: .76, colour: '#e2553d',
    base: { you: .24, granger: .50, vale: .14, other: .12 },
    ideal: { econ: -1.8, climate: -1, social: -1, immig: -1.8, world: -1.2 },
    sal:   { econ: 1.3, climate: .8, social: .9, immig: 1.1, world: .8 },
    note: 'Union card, long memory, longer commute.' },
  { id: 'suburb', name: 'Suburban Middles', short: 'Suburbs', weight: .24, turnout: .86, colour: '#f2b134',
    base: { you: .29, granger: .34, vale: .27, other: .10 },
    ideal: { econ: .6, climate: .4, social: 0, immig: -.4, world: .2 },
    sal:   { econ: 1.1, climate: .7, social: .8, immig: .9, world: .6 },
    note: 'Two cars, one mortgage, no patience.' },
  { id: 'business', name: 'Enterprise Crowd', short: 'Business', weight: .15, turnout: .87, colour: '#7d97f8',
    base: { you: .26, granger: .20, vale: .44, other: .10 },
    ideal: { econ: 2, climate: -.8, social: -.3, immig: .8, world: 1.2 },
    sal:   { econ: 1.5, climate: .6, social: .3, immig: .6, world: .8 },
    note: 'Reads the bond market before breakfast.' },
  { id: 'rural', name: 'Rural Shires', short: 'Rural', weight: .13, turnout: .82, colour: '#7bc96f',
    base: { you: .18, granger: .46, vale: .18, other: .18 },
    ideal: { econ: .4, climate: -1.8, social: -1.6, immig: -1, world: -1.6 },
    sal:   { econ: 1.1, climate: 1.2, social: 1.0, immig: .9, world: .9 },
    note: 'Two tractors, one dentist, zero trust in the capital.' },
  { id: 'public', name: 'Public Sector', short: 'Public', weight: .09, turnout: .79, colour: '#c9a2f2',
    base: { you: .33, granger: .12, vale: .41, other: .14 },
    ideal: { econ: -2, climate: 1.4, social: 1.4, immig: 1.2, world: 1.2 },
    sal:   { econ: 1.2, climate: .9, social: 1.0, immig: .6, world: .8 },
    note: 'Runs the country; would like to be paid for it.' }
];

const BLOCIDS = BLOCS.map(b => b.id);

const RIVALS = {
  granger: {
    id: 'granger', name: 'Vic Granger', party: 'The Iron Front', short: 'Granger',
    colour: '#e2553d', tag: 'Populist insurgent',
    pos: { econ: -2, climate: -1.2, social: -2, immig: -2, world: -2 },
    bio: 'Former forklift salesman. Says the quiet part, then says it again louder.'
  },
  vale: {
    id: 'vale', name: 'Dr Ines Vale', party: 'Civic Alliance', short: 'Vale',
    colour: '#7d97f8', tag: 'Technocratic liberal',
    pos: { econ: .6, climate: 1.6, social: 1.6, immig: 1.1, world: 1.6 },
    bio: 'Ex-central banker. Has a 140-page plan and will read it to you.'
  }
};

/* Starting platforms — your "instincts" */
const PRESETS = {
  centre: { id: 'centre', name: 'The Fixer', blurb: 'Trust the middle. Bore them into voting for you.',
    pos: { econ: .1, climate: .2, social: .1, immig: 0, world: .3 }, trust: 62, funds: 96 },
  left:   { id: 'left', name: 'The Standard-Bearer', blurb: 'Tax the top, house the young, save the rivers.',
    pos: { econ: -1.5, climate: 1.6, social: 1.4, immig: 1, world: .8 }, trust: 52, funds: 64 },
  right:  { id: 'right', name: 'The Iron Voice', blurb: 'Borders, jobs, flags. Simple words, big rooms.',
    pos: { econ: -.6, climate: -.8, social: -1.6, immig: -1.8, world: -.8 }, trust: 50, funds: 70 },
  market: { id: 'market', name: 'The Spreadsheet', blurb: 'Growth pays for everything. Probably.',
    pos: { econ: 1.8, climate: .2, social: .2, immig: .6, world: 1 }, trust: 56, funds: 96 }
};

/* 120 seats across six constituency types */
const SEAT_TYPES = [
  { id: 'harbour', name: 'Harbour Cities', count: 18, mix: { youth: .34, public: .14, suburb: .22, business: .14, heartland: .06, rural: .10 },
    places: ['Wexford Quay', 'Saltmarsh', 'Ostend Row', 'Kettle Dock', 'Lantern Hill', 'Mercy Bay'] },
  { id: 'campus', name: 'University Wards', count: 10, mix: { youth: .42, public: .12, suburb: .22, business: .08, heartland: .08, rural: .08 },
    places: ['St Anselm', 'Bramwell', 'King\'s Norton', 'Harrow Gate', 'Fenwick', 'Ellery'] },
  { id: 'foundry', name: 'Foundry Towns', count: 24, mix: { heartland: .42, public: .12, suburb: .16, business: .08, rural: .14, youth: .08 },
    places: ['Cokeworth', 'Ashby North', 'Dunmoor', 'Blackwell', 'Thornbury', 'Grimsdale'] },
  { id: 'lawn', name: 'Lawn & Driveway', count: 28, mix: { suburb: .46, business: .16, heartland: .14, rural: .10, youth: .08, public: .06 },
    places: ['Oakhurst', 'Pine Ridge', 'Elmfield', 'Chandler\'s Ford', 'Wexley', 'Bramble Hill'] },
  { id: 'fen', name: 'Vale & Fen', count: 22, mix: { rural: .40, heartland: .20, suburb: .20, business: .12, public: .02, youth: .06 },
    places: ['Marsh End', 'Coldharbour', 'Long Furlong', 'Reedham', 'Barleymoor', 'Stanwick'] },
  { id: 'glass', name: 'Glass Tower Districts', count: 18, mix: { business: .44, suburb: .26, public: .04, heartland: .10, youth: .08, rural: .08 },
    places: ['Exchange Quarter', 'Vintry', 'Copper Court', 'Aldgate Rise', 'Pier Nine', 'Bishop\'s Gate'] }
];

/* ============================================================
   INCIDENTS
   Effects: trust, funds, energy, momentum, warm{bloc}, pos{axis}
   ============================================================ */
const EVENTS = [
  { id: 'leak', tag: 'Scandal', w: 1, title: 'The leaked email',
    text: '<p>A junior staffer\'s email leaks. In it, the party\'s digital director calls your target voters <em>"the sort of people who buy scratchcards for a living."</em> It is screenshotted 40,000 times before lunch.</p>',
    opts: [
      { label: 'Fire him on camera', sub: 'Own it within the hour, take no questions.',
        fx: { trust: 3, momentum: .2, warm: { heartland: .05, rural: .04, youth: .02 } },
        out: 'The speed of the sacking buys you the afternoon. "At least she acts," says a voter in Ashby North, who was going to vote Granger.' },
      { label: 'Blame the leaker, not the words', sub: 'Attack the leak as a dirty trick.',
        fx: { trust: -5, momentum: -.4, warm: { business: .03 } },
        out: 'You win the news cycle and lose the argument. The clip of you saying "I haven\'t read it" runs on a loop behind Granger\'s next speech.' },
      { label: 'Do a scratchcard photo-op', sub: 'Self-aware, slightly humiliating, very shareable.',
        fx: { trust: -1, momentum: .8, warm: { heartland: .08, suburb: .04, youth: .03 } },
        out: 'You lose £20 on scratchcards outside a corner shop and the internet decides you are, briefly, human. Momentum is a hell of a drug.' }
    ] },

  { id: 'closure', tag: 'Economy', w: 1.2, title: 'Four hundred jobs, one shift',
    text: '<p>Halverston Steel announces 400 redundancies in a seat you must win. The union convenor is on the phone before the press release is spell-checked. The plant\'s owners want a tax break to stay.</p>',
    opts: [
      { label: 'Pledge a rescue package', sub: '£40m of public money, on the record.',
        fx: { funds: -12, pos: { econ: -.5 }, warm: { heartland: .14, rural: .05, public: .05, business: -.05 }, trust: -1 },
        out: 'The pledge lands like a hymn in Foundry Towns. Two economists call it "unfunded". One of them is running for Vale.' },
      { label: 'Say the market must adapt', sub: 'Painful but honest. Growth is the answer.',
        fx: { warm: { business: .09, heartland: -.13, rural: -.05 }, pos: { econ: .5 }, trust: 1, momentum: -.3 },
        out: 'You are described as "courageous" by a newspaper that would never print the word without a hyphen. Granger is in Halverston by 4pm.' },
      { label: 'Walk the picket line', sub: 'No promises, just presence.',
        fx: { momentum: .5, warm: { heartland: .10, public: .06 }, trust: 2 },
        out: 'You don\'t say much. You stand in the rain in a bad coat for ninety minutes and it is the best footage of the campaign so far.' }
    ] },

  { id: 'flood', tag: 'Climate', w: 1, title: 'The water comes back',
    text: '<p>Second flood in fourteen months. Twelve thousand homes under. The rural shires blame the dredging budget; the cities blame the climate; the insurers blame everyone.</p>',
    opts: [
      { label: 'Name the cause: climate', sub: 'Green investment, hard commitments.',
        fx: { pos: { climate: .8 }, warm: { youth: .10, public: .07, suburb: .02, rural: -.07 }, momentum: .2 },
        out: 'The speech is serious and specific. It plays beautifully in the cities, and is cut to eight seconds of you saying "climate" on the rural evening news.' },
      { label: 'Name the cause: broken levees', sub: 'Concrete and competence, not sermons.',
        fx: { warm: { rural: .09, heartland: .05, suburb: .05, business: .03 }, trust: 2, pos: { climate: -.3 } },
        out: 'You promise pumps, not platitudes. In Marsh End they put your poster in a window, which is the local equivalent of a papal endorsement.' },
      { label: 'Refuse to politicise it', sub: 'Visit, listen, say nothing.',
        fx: { momentum: -.5, trust: 3, warm: { rural: .04, suburb: .03 } },
        out: 'Dignified. Unquotable. The flood is above the fold for nine days and you are nowhere in the story.' }
    ] },

  { id: 'dinner', tag: 'Money', w: 1.1, title: 'A very expensive dinner',
    text: '<p>Hedge-fund legend Royston Pell will host a £50,000-a-head dinner. He wants one photograph, one sentence about "unlocking enterprise", and no questions about where the money was in 2008.</p>',
    opts: [
      { label: 'Take the money', sub: 'Smile, eat the fish, bank it.',
        fx: { funds: 42, trust: -6, warm: { business: .10, heartland: -.05, youth: -.04 } },
        out: 'The campaign account swells. Somebody photographs a prawn. The photograph has legs.' },
      { label: 'Refuse, loudly', sub: 'Make him the villain of a stump speech.',
        fx: { trust: 4, momentum: .4, warm: { heartland: .05, youth: .05, business: -.06 } },
        out: '"I don\'t want his money," you say, and the line is clipped before you reach the car. It is the most shared twelve seconds of your week.' },
      { label: 'Go, then leak it yourself', sub: 'Free money and a story about refusing it.',
        fx: { funds: 42, trust: 1, momentum: .6, warm: { business: -.04, youth: .03 } },
        out: 'You attend, you take the cheque, you release the audio at 6am. Pell calls it "a betrayal" — which is, on balance, a good quote to own.' }
    ] },

  { id: 'heckle', tag: 'Character', w: 1, title: 'The clip',
    text: '<p>At a market stall, a pensioner asks about heating bills. You say, "Look, we all have to make choices." In the clip, it sounds like a threat.</p>',
    opts: [
      { label: 'Apologise, with a joke', sub: 'Defuse it before the weekend.',
        fx: { trust: 3, momentum: .2, warm: { suburb: .04, rural: .03 } },
        out: '"Poor choice of words. Unlike my choice of jacket." The joke is fine. The apology is better.' },
      { label: 'Double down', sub: 'Never apologise for competence.',
        fx: { momentum: .5, trust: -4, warm: { business: .04, heartland: -.04 } },
        out: 'You gain a reputation for spine and lose a reputation for warmth. Spines poll well in theory.' },
      { label: 'Blame the editing', sub: 'Claim it was cut together.',
        fx: { trust: -3, momentum: -.5 },
        out: 'The full unedited clip appears within six hours. It is worse. It is always worse.' }
    ] },

  { id: 'border', tag: 'Borders', w: 1, title: 'Traffickers and boats',
    text: '<p>A crossing point is overwhelmed after a smuggling ring is broken up. Eleven hundred people are in a holding centre built for four hundred. The pictures are grim and the polling is worse.</p>',
    opts: [
      { label: 'Deploy patrols, promise returns', sub: 'Strength first, sympathy later.',
        fx: { pos: { immig: -1 }, warm: { heartland: .11, rural: .07, suburb: .05, youth: -.08 }, momentum: .3 },
        out: 'Numbers move in Foundry Towns within a day. In the cities, a thousand people change their profile picture to a life jacket.' },
      { label: 'Emergency processing, legal routes', sub: 'Slow, expensive, humane.',
        fx: { pos: { immig: .8 }, funds: -8, warm: { youth: .08, public: .06, business: .04, heartland: -.08 }, trust: 3 },
        out: '"Orderly" is the word you use eleven times. It tests well with people who have never had to say it to a crowd of nine hundred.' },
      { label: 'Broker a regional deal', sub: 'Fly out. Come back with a communiqué.',
        fx: { pos: { world: 1 }, trust: 4, momentum: .1, warm: { suburb: .03, business: .04, heartland: -.03 } },
        out: 'Two neighbours, one memorandum, no photographs anybody wants. It will save thousands of lives, probably, and win you nothing.' }
    ] },

  { id: 'strike', tag: 'Labour', w: 1, title: 'The strike ballot',
    text: '<p>Rail workers vote 84% to strike. The cities stop. The unions want you on the platform; the commuters want you somewhere else entirely.</p>',
    opts: [
      { label: 'Stand with the strikers', sub: 'Picket line, flask, no coat.',
        fx: { warm: { heartland: .12, public: .09, youth: .04, business: -.09, suburb: -.05 }, pos: { econ: -.6 }, momentum: .3 },
        out: 'A photograph of you holding a cardboard cup becomes a mural in three cities and a hostile editorial in nine papers.' },
      { label: 'Broker a deal in a hotel', sub: 'Both sides leave furious but moving.',
        fx: { funds: -10, trust: 4, warm: { suburb: .07, business: .04, heartland: .02, public: -.03 }, momentum: .2 },
        out: 'Fourteen hours, two pots of coffee, one agreement nobody likes. It is, everyone concedes, governing.' },
      { label: 'Legislate minimum service', sub: 'Keep the trains running.',
        fx: { pos: { econ: .4 }, warm: { business: .08, suburb: .05, heartland: -.10, public: -.08 }, momentum: .1 },
        out: 'The trains run at 40%. The argument runs at full capacity for a fortnight.' }
    ] },

  { id: 'housing', tag: 'Housing', w: 1.1, title: 'Rent is the whole economy now',
    text: '<p>A thirty-one-year-old nurse tells a phone-in that she has moved four times in three years. The clip has nine million views. Your housing policy is currently a PDF nobody has read.</p>',
    opts: [
      { label: 'Rent freeze for two years', sub: 'Immediate, popular, economists will riot.',
        fx: { pos: { econ: -.5, social: .3 }, warm: { youth: .15, public: .06, business: -.10, suburb: -.03 }, momentum: .4 },
        out: 'Young Renters hear you for the first time. Landlord associations buy billboard space by Tuesday.' },
      { label: 'Build on the green belt', sub: 'Supply is the answer. Say the words.',
        fx: { pos: { climate: -.4, econ: .4 }, warm: { youth: .04, business: .07, suburb: -.06, rural: -.06 }, trust: 2 },
        out: '"Build" is a brave word to say into a microphone in Oakhurst. Your housing numbers are, at least, numbers.' },
      { label: 'Housing is a market', sub: 'Let supply and demand sort it out.',
        fx: { warm: { youth: -.10, business: .05 }, momentum: -.3, trust: -2 },
        out: 'You say it calmly. The nurse\'s clip gets a sequel, and you are in it.' }
    ] },

  { id: 'chef', tag: 'Scandal', w: .9, title: 'The £90,000 chef',
    text: '<p>Receipts surface: a private chef, a rented villa, and a "stakeholder engagement" line item the size of a small hospital wing. All of it within the rules. None of it defensible in a supermarket car park.</p>',
    opts: [
      { label: 'Repay every penny', sub: 'Personal cheque, public apology.',
        fx: { funds: -18, trust: 2, momentum: -.2 },
        out: 'The repayment is honoured in the same breath as the offence. You are, the papers agree, "contrite" — which is the second-worst word in politics.' },
      { label: 'Insist it was in the rules', sub: 'Legally watertight, politically porous.',
        fx: { trust: -9, momentum: -.5 },
        out: 'Every interview for ten days begins with a question about lobster.' },
      { label: 'Turn it into a joke ad', sub: '"Some people cook the books. I hired one."',
        fx: { momentum: 1, trust: -4, warm: { youth: .04 } },
        out: 'It is either the bravest or the stupidest ad of the cycle. It is definitely the most watched.' }
    ] },

  { id: 'deepfake', tag: 'Technology', w: .9, title: 'The deepfake',
    text: '<p>A fabricated video of you shouting at a child spreads to four million people in an evening. Half of them still believe it after the debunk. The platform\'s spokesperson calls it "a content moderation challenge".</p>',
    opts: [
      { label: 'Demand regulation', sub: 'Make the platforms answerable.',
        fx: { trust: 3, warm: { youth: .05, suburb: .03, business: -.03 }, pos: { social: .3 } },
        out: 'You hold up a printout of the platform\'s terms of service. It is a good prop. Nobody reads it.' },
      { label: 'Make a counter-ad with the fake', sub: 'Steal the format. Flood the zone.',
        fx: { momentum: .9, trust: -2, funds: -6 },
        out: 'Your own version — "I would never shout at a child, I\'d shout at a regulator" — outperforms the original. Vale calls it "unserious". It is.' },
      { label: 'Say nothing', sub: 'Don\'t feed it.',
        fx: { momentum: -.4, trust: 1 },
        out: 'Silence is dignified. Silence does not trend. The lie outlives the correction by a week, which is three lifetimes.' }
    ] },

  { id: 'farm', tag: 'Rural', w: .9, title: 'The inheritance tax row',
    text: '<p>Farming families say the new levy will force them to sell land their grandparents broke their backs on. Treasury says it affects 4% of estates. Both are correct, which is the problem.</p>',
    opts: [
      { label: 'Exempt family farms', sub: 'Concede before the tractor protest.',
        fx: { funds: -6, warm: { rural: .13, heartland: .05, public: -.04 }, trust: 1 },
        out: 'The tractors turn around at the county line. A shire paper runs the headline EVERYONE LISTENED.' },
      { label: 'Hold the line', sub: 'The Treasury needs the money.',
        fx: { warm: { rural: -.12, suburb: -.02, public: .06 }, trust: 2, momentum: -.2 },
        out: 'You are booed at a livestock auction, which is a specific and memorable experience.' },
      { label: 'Send the deputy to listen', sub: 'Absorb the anger without conceding.',
        fx: { warm: { rural: .02 }, momentum: -.1, trust: 1 },
        out: 'It works, mostly. Rural Shires file you under "not an enemy, yet".' }
    ] },

  { id: 'hospital', tag: 'Health', w: 1, title: 'Corridor care',
    text: '<p>A twelve-hour wait in a hospital corridor, filmed on a phone, becomes the story of the week. The health service is short of 40,000 staff and every party knows the arithmetic.</p>',
    opts: [
      { label: 'Recruit 40,000 staff', sub: 'Costed, phased, expensive.',
        fx: { funds: -10, warm: { public: .12, youth: .04, suburb: .06, business: -.04 }, trust: 3, pos: { econ: -.4 } },
        out: 'The number is memorable, which is 80% of the battle, and the recruitment plan is real, which is the other 20%.' },
      { label: 'Blame the last government', sub: 'True, familiar, exhausted.',
        fx: { momentum: -.3, warm: { heartland: .02 }, trust: -2 },
        out: 'It plays to the base and nobody else. Even the base has heard it before.' },
      { label: 'Move to an insurance model', sub: 'Radical. Efficient on paper.',
        fx: { pos: { econ: .8 }, warm: { business: .09, public: -.14, suburb: -.08, heartland: -.04 }, trust: -2 },
        out: 'You have opened a debate you cannot win in four weeks and cannot close in four years.' }
    ] },

  { id: 'sting', tag: 'Media', w: .85, title: 'The reporter with a fake chequebook',
    text: '<p>A journalist poses as a donor and records ninety minutes of your campaign manager promising "access" in exchange for "support". It is not illegal. It is not survivable either.</p>',
    opts: [
      { label: 'Sack the manager, publish the rules', sub: 'Draw a hard line.',
        fx: { trust: 5, momentum: -.2, funds: -4, warm: { youth: .03, suburb: .04, business: -.03 } },
        out: 'You publish a donations code nobody asked for. It becomes, unexpectedly, a policy the other parties have to copy.' },
      { label: 'Stand by your manager', sub: 'Loyalty is a strategy.',
        fx: { trust: -6, momentum: -.3, warm: { heartland: .03, business: .03 } },
        out: '"Nothing improper happened" is a sentence that sounds like a confession when said quickly.' },
      { label: 'Sue the newspaper', sub: 'Change the story to a legal one.',
        fx: { funds: -12, momentum: -.5, trust: -2 },
        out: 'The injunction is granted, then lifted, then quoted in every broadcast for a week.' }
    ] },

  { id: 'endorse', tag: 'Establishment', w: .85, title: 'The old leader calls',
    text: '<p>The previous leader — still beloved, still radioactive — offers to appear with you. A stage, a handshake, a photograph that will follow you to the grave whichever way you choose.</p>',
    opts: [
      { label: 'Accept the endorsement', sub: 'Borrow the affection.',
        fx: { funds: 8, warm: { suburb: .06, rural: .04, heartland: .02, youth: -.04 }, momentum: -.2 },
        out: 'The handshake moves the suburbs by two points, the way a warm bath moves a fever.' },
      { label: 'Politely decline', sub: 'This is a new party now.',
        fx: { momentum: .5, trust: 2, warm: { youth: .04, suburb: -.03 } },
        out: '"The party I lead does not need a chaperone." It is rude, and rudeness reads as freshness.' },
      { label: 'Give them a junior role', sub: 'Neutralise them with work.',
        fx: { trust: -1, momentum: .1, warm: { suburb: .03, heartland: .02, youth: -.02 } },
        out: 'They are now in charge of "constitutional renewal", which means a committee, which means silence.' }
    ] },

  { id: 'blackout', tag: 'Competence', w: .85, title: 'Six hours dark',
    text: '<p>A grid failure blacks out three cities during peak television. Nobody knows why. Everybody knows it is your fault, because that is what governments are for.</p>',
    opts: [
      { label: 'Own it, fire someone', sub: 'Take responsibility in the first hour.',
        fx: { trust: 4, momentum: -.1, warm: { suburb: .04, business: .03 } },
        out: 'The regulators resign. You apologise four times in one sentence. It is, oddly, the most prime-ministerial you have looked.' },
      { label: 'Blame the regulator', sub: 'They were, in fact, asleep at the switch.',
        fx: { trust: -4, momentum: .1 },
        out: 'You are technically right and politically smaller for it.' },
      { label: 'Promise a moonshot', sub: 'A national grid authority, by 2030.',
        fx: { funds: -8, pos: { climate: .5 }, warm: { youth: .05, public: .05, business: -.02 }, momentum: .3 },
        out: 'Announcing a five-year plan six hours into a blackout is either vision or displacement activity.' }
    ] },

  { id: 'rivalgaffe', tag: 'Opposition', w: .9, title: 'Granger says the thing',
    text: '<p>Granger, on camera, describes a whole region of the country as "people who\'ve given up". His pollsters are visibly sweating. Your team has a cut ready in twenty minutes.</p>',
    opts: [
      { label: 'Run the attack ad tonight', sub: 'Hammer it for a week.',
        fx: { momentum: .7, warm: { heartland: .05, youth: .03, rural: .04 }, trust: -1 },
        out: 'The ad writes itself: his words, their faces, your silence. It is devastating and everybody involved knows it is a little unfair.' },
      { label: 'Rise above it', sub: 'Say the country deserves better.',
        fx: { trust: 3, momentum: .2, warm: { suburb: .04 } },
        out: 'You refuse to repeat the quote. You repeat it three times explaining why you won\'t repeat it.' },
      { label: 'Say it for him, sympathetically', sub: '"He\'s not a bad man, he\'s just never been here."',
        fx: { momentum: .4, trust: 1, warm: { heartland: .04, rural: .03 } },
        out: 'The condescension is so richly layered that both sides claim it as a win.' }
    ] },

  { id: 'blockade', tag: 'Protest', w: .8, title: 'The blockade',
    text: '<p>Climate activists have glued themselves to a motorway. Four hundred thousand commuters are late. The activists want you to say their names. The commuters want them removed with a forklift.</p>',
    opts: [
      { label: 'Meet the protesters', sub: 'Publicly, calmly, on camera.',
        fx: { warm: { youth: .08, public: .04, suburb: -.05, heartland: -.03 }, trust: 1, momentum: .2 },
        out: 'You sit on the tarmac in a suit and listen for forty minutes. Half the country calls it leadership; the other half calls it hostage-taking with better lighting.' },
      { label: 'Clear the road', sub: 'Order matters more than sympathy.',
        fx: { warm: { suburb: .08, heartland: .05, business: .05, youth: -.08 }, pos: { social: -.3 }, momentum: .2 },
        out: 'The police move in at 5:40am. The images are ugly and the traffic flows. Both facts get equal airtime.' },
      { label: 'Say nothing at all', sub: 'It is not your protest.',
        fx: { momentum: -.3, trust: 2 },
        out: 'You spend the day in a factory in Ashby North, saying the word "apprenticeship" eleven times.' }
    ] },

  { id: 'currency', tag: 'Economy', w: .8, title: 'The gilt wobble',
    text: '<p>Borrowing costs jump after a bad auction. The business pages use the word "credibility". Your spending plans are now being priced by people who will never vote for you and can end your government by Thursday.</p>',
    opts: [
      { label: 'Reassure the markets', sub: 'Fiscal rules, published today.',
        fx: { trust: 2, warm: { business: .10, suburb: .03, public: -.06, youth: -.04 }, pos: { econ: .5 }, momentum: -.2 },
        out: 'The spreads narrow. The unions call it a betrayal before the press conference ends.' },
      { label: 'Attack "the bond vigilantes"', sub: 'Populism with a yield curve.',
        fx: { momentum: .7, warm: { heartland: .08, youth: .04, business: -.12 }, funds: -6, trust: -2 },
        out: 'It is a great line. The market does not have a sense of humour, and it votes every second of every day.' },
      { label: 'Say nothing, brief the FT', sub: 'Let the grown-ups handle it.',
        fx: { trust: 1, warm: { business: .05, heartland: -.04 }, momentum: -.1 },
        out: 'The page-three denial is precisely calibrated. Nobody outside the City notices, which is the point.' }
    ] },

  { id: 'culture', tag: 'Society', w: .9, title: 'The curriculum row',
    text: '<p>A school board votes to change what children are taught about the country\'s history. Both sides have booked the same television studio and neither will accept a shared panel.</p>',
    opts: [
      { label: 'Back the new curriculum', sub: 'Modern, contested, right.',
        fx: { pos: { social: .6 }, warm: { youth: .09, public: .06, business: -.03, rural: -.09, heartland: -.06 }, momentum: .1 },
        out: 'You use the word "honest" nineteen times. In the shires it is clipped and replayed as evidence.' },
      { label: 'Back the parents', sub: 'Local choice, national tradition.',
        fx: { pos: { social: -.6 }, warm: { rural: .10, suburb: .07, heartland: .06, youth: -.08 }, momentum: .2 },
        out: 'You are the party of the kitchen table again. The teachers\' unions unfurl a banner with your face on it, upside down.' },
      { label: 'This is a local matter', sub: 'Refuse the fight entirely.',
        fx: { trust: 2, momentum: -.4, warm: { suburb: .02 } },
        out: 'The row burns for a week without you, then a minister\'s quote drags you into it anyway.' }
    ] },

  { id: 'pact', tag: 'Strategy', w: .8, title: 'The smaller parties want a word',
    text: '<p>Three minor parties — the Greens, the Regionalists, and a party named after a pub — offer a non-aggression pact. No candidates against each other in 30 seats. In exchange: three policy asks and one very awkward joint press conference.</p>',
    opts: [
      { label: 'Sign the pact', sub: 'Trade purity for seats.',
        fx: { trust: -2, momentum: .3, warm: { youth: .06, rural: .06, public: .04, suburb: -.02 }, pos: { climate: .3, econ: -.2 }, flag: 'pact' },
        out: 'Thirty seats become winnable overnight. The photograph of you beside a man in a pub-themed rosette becomes a meme within the hour.' },
      { label: 'Take the asks, skip the pact', sub: 'Steal the policies, dodge the photo.',
        fx: { trust: -1, warm: { youth: .04, rural: .04, public: .03 }, momentum: .1, pos: { climate: .2 } },
        out: 'You adopt their three asks and announce them yourself. The Greens call it "theft", then vote for you anyway.' },
      { label: 'No deals', sub: 'Go it alone.',
        fx: { momentum: .2, warm: { suburb: .04, business: .03, youth: -.03 }, trust: 1 },
        out: '"I don\'t do back rooms." It is a clean sentence and it costs you thirty seats\' worth of arithmetic.' }
    ] },

  { id: 'whistle', tag: 'Scandal', w: .75, title: 'A whistleblower in your own office',
    text: '<p>A senior official says your office buried an internal report on procurement waste. They are right. They also have a solicitor, a Sunday paper, and nothing left to lose.</p>',
    opts: [
      { label: 'Publish the report in full', sub: 'Bleed once, on your terms.',
        fx: { trust: 6, momentum: -.4, warm: { public: .05, suburb: .04 } },
        out: 'It is a bad day and a good decision. Two columnists use the phrase "unusually honest", which in this business is a full-page endorsement.' },
      { label: 'Discipline the whistleblower', sub: 'Control the leak.',
        fx: { trust: -8, momentum: -.5, warm: { heartland: -.04 } },
        out: 'The story becomes the cover-up within one news cycle. It always does. It always will.' },
      { label: 'Announce a review', sub: 'Process as anaesthetic.',
        fx: { trust: -1, momentum: -.2, funds: -4 },
        out: 'A review is announced. It reports in eighteen months, after the election, into a filing cabinet.' }
    ] },

  { id: 'ai', tag: 'Technology', w: .7, title: 'The factory with no workers',
    text: '<p>A new automated plant opens with 900 robots and 60 staff. The town needs the investment. The country needs the jobs. The photographs are extraordinary and the arithmetic is awful.</p>',
    opts: [
      { label: 'Cut the ribbon, promise retraining', sub: 'Growth now, transition later.',
        fx: { warm: { business: .09, suburb: .03, heartland: -.06, youth: .02 }, funds: 6, pos: { econ: .4 }, trust: 1 },
        out: 'You stand in front of a robot arm that is, unmistakably, doing your job better than you.' },
      { label: 'Tax the robots', sub: 'A levy to fund the transition.',
        fx: { pos: { econ: -.7 }, warm: { heartland: .10, public: .06, business: -.11 }, momentum: .4, trust: -1 },
        out: 'The slogan writes itself. Three venture capitalists announce they are "reviewing their investment in the country".' },
      { label: 'Stay away entirely', sub: 'No photograph, no blame.',
        fx: { momentum: -.2, warm: { heartland: -.02 } },
        out: 'Granger cuts the ribbon instead. He wears a hard hat backwards and it works.' }
    ] },

  { id: 'pension', tag: 'Welfare', w: .75, title: 'The pensioners\' petition',
    text: '<p>Two million signatures on a petition to protect the winter allowance. The cost is £9bn. The alternative is a winter of headlines about pensioners choosing between heat and food.</p>',
    opts: [
      { label: 'Protect it in full', sub: 'Find the money elsewhere.',
        fx: { funds: -8, warm: { suburb: .07, rural: .09, heartland: .05, youth: -.05, business: -.03 }, trust: 2 },
        out: 'The grey vote is yours, in the way that a very reliable friend is yours.' },
      { label: 'Means-test it', sub: 'Help those who need it.',
        fx: { pos: { econ: .3 }, trust: 1, warm: { business: .05, suburb: -.07, rural: -.06, youth: .02 }, momentum: -.2 },
        out: 'The policy is correct. The phrase "means-test" is not, and the phrase is what gets broadcast.' },
      { label: 'Promise a bigger one', sub: 'Outbid everyone.',
        fx: { funds: -14, warm: { suburb: .08, rural: .08, business: -.06, youth: -.03 }, trust: -2, momentum: .3 },
        out: 'You win the auction. The Institute for Fiscal Studies publishes a paragraph that will be quoted in your obituary.' }
    ] },

  { id: 'rebellion', tag: 'Party', w: 1.1, when: G => G.unity < 45,
    title: 'The men in grey suits',
    text: '<p>Three former ministers are briefing that the campaign is "drifting". One of them uses the phrase "leadership question" on a radio show at 7:40am and then denies it at 8:15. Your whips are counting arms at the tea break.</p>',
    opts: [
      { label: 'Confront them publicly', sub: 'Name names, force a fight.',
        fx: { unity: -6, momentum: 0.6, trust: -1 },
        out: 'You win the room and lose the month. Two of the three fall in behind you; the third becomes a permanent source.' },
      { label: 'Buy them off with jobs', sub: 'Shadow cabinet reshuffle, tonight.',
        fx: { unity: 12, momentum: -0.3, funds: -4, trust: -2 },
        out: 'Titles are cheaper than arguments. By Friday everyone is loyal, on the record, and slightly resentful.' },
      { label: 'Ignore it and campaign', sub: 'Don\'t dignify the briefing.',
        fx: { trust: 2, unity: -4, momentum: 0.2 },
        out: 'It dies down in four days. In four weeks, unnamed sources are still being quoted from "inside the campaign".' }
    ] },

  { id: 'oldarticle', tag: 'Character', w: .95, title: 'A student newspaper resurfaces',
    text: '<p>An opinion column you wrote at twenty-two has been found. It is not criminal. It is not defensible either, and the byline has your face next to it in a font that was funny in 2009.</p>',
    opts: [
      { label: '"I was 22 and wrong."', sub: 'One line, then move on.',
        fx: { trust: 2, momentum: -0.1, warm: { youth: .03, public: .02 } },
        out: 'The sentence is repeated approvingly by people who have also been 22 and wrong. It costs you a day.' },
      { label: 'Explain the context', sub: 'Three paragraphs of nuance.',
        fx: { trust: -3, momentum: -0.3, warm: { suburb: -.02 } },
        out: 'Nuance is what people call it when you cannot say sorry in fewer than forty words.' },
      { label: 'Attack the source', sub: 'Ask who leaked it.',
        fx: { trust: -5, momentum: 0.2, unity: -2 },
        out: 'The question of who leaked it becomes a bigger story than the column.' }
    ] },

  { id: 'mayor', tag: 'Endorsement', w: .9, title: 'The mayor of the biggest city',
    text: '<p>She is popular, independent, and has just offered to appear with you in three marginals. She also wants a commitment on transport funding that her own council has been lobbying for, for years, without success.</p>',
    opts: [
      { label: 'Take the deal', sub: 'Money for the city, her on the stage.',
        fx: { funds: -10, warm: { youth: .06, suburb: .05, heartland: .02 }, trust: 1 },
        out: 'The photograph in the tram depot does more for you than a week of advertising, and rather less for the Treasury.' },
      { label: 'Warm words, no money', sub: 'Praise her, promise nothing.',
        fx: { momentum: -0.2, warm: { youth: -.02 } },
        out: 'She appears with you anyway, and is noticeably less enthusiastic about it in every subsequent interview.' },
      { label: 'Pledge the money in full', sub: 'Go bigger than she asked.',
        fx: { funds: -18, warm: { youth: .09, suburb: .06, public: .05 }, trust: -2, pos: { econ: -.3 } },
        out: 'The pledge is generous enough to make the front pages in the city and the business pages elsewhere.' }
    ] },

  { id: 'energybills', tag: 'Cost of living', w: 1.1, title: 'The winter bills letter',
    text: '<p>A pensioner shows a television crew her energy bill and then, quietly, her bank balance. The numbers do not work. Every party has a plan; none of them is quick enough to help her this winter.</p>',
    opts: [
      { label: 'Emergency price cap', sub: 'Announce it today.',
        fx: { funds: -16, warm: { suburb: .07, heartland: .08, rural: .05, business: -.06 }, pos: { econ: -.6 }, trust: 1 },
        out: 'The cap is popular, immediate, and expensive in a way that will be quoted at you for years.' },
      { label: 'Targeted support only', sub: 'Means-tested, defensible.',
        fx: { funds: -8, warm: { suburb: .03, heartland: .03, youth: -.02 }, trust: 3 },
        out: 'The economists approve. The phrase "targeted" sounds like "not you" to about four million people.' },
      { label: 'Blame the global market', sub: 'It is, mostly, true.',
        fx: { trust: -4, momentum: -0.3, warm: { heartland: -.03 } },
        out: 'True, and heard as an excuse. The clip runs under the words "SHE CAN\'T AFFORD TO HEAT HER HOME".' }
    ] },

  { id: 'databreach', tag: 'Technology', w: .85, title: 'The database',
    text: '<p>A campaign volunteer has left a spreadsheet of four million contact records on a public server. Names, addresses, and a column headed "likely to switch" next to people\'s real details.</p>',
    opts: [
      { label: 'Disclose immediately, report it', sub: 'Full transparency, full humiliation.',
        fx: { trust: 4, momentum: -0.4, funds: -6 },
        out: 'The Information Commissioner praises your speed. The press conference is unbearable and over in twenty minutes.' },
      { label: 'Fix it quietly', sub: 'Delete, deny, hope.',
        fx: { trust: -7, momentum: -.2 },
        out: 'It surfaces six days later, along with the fact that you knew six days earlier.' },
      { label: 'Blame the volunteer', sub: 'They were careless. Say so.',
        fx: { trust: -3, unity: -3, warm: { youth: -.02 } },
        out: 'A 19-year-old takes the blame for a system your campaign built. It is not a good look in the group chat.' }
    ] },

  { id: 'interview', tag: 'Media', w: 1, title: 'The grilling',
    text: '<p>Forty minutes, one interviewer, no notes and no allies. The first question is about the £22bn black hole in your costings, and it is a good question.</p>',
    opts: [
      { label: 'Answer it directly', sub: 'Take the hit, show the arithmetic.',
        fx: { trust: 4, momentum: -0.1 },
        out: 'You concede a number that had not previously been public. Your spinners age visibly, and the interview is judged a win.' },
      { label: 'Attack the interviewer', sub: 'Change the subject aggressively.',
        fx: { momentum: 0.5, trust: -5, warm: { heartland: .02 } },
        out: 'Three clips travel. None of them contain the answer, and all of them contain your face going red.' },
      { label: 'Repeat the same line, four times', sub: 'Stay on message, die on message.',
        fx: { momentum: -0.5, trust: -2, unity: -2 },
        out: '"Let me be clear" is said eleven times. Someone edits it to music by lunchtime.' }
    ] },

  { id: 'storm', tag: 'Competence', w: .8, title: 'The storm',
    text: '<p>Eighty-mile winds, forty thousand homes without power, and a prime-time bulletin that needs a government minister standing somewhere wet saying something useful.</p>',
    opts: [
      { label: 'Go, in boots, and stay', sub: 'Three days in the affected areas.',
        fx: { energy: -14, trust: 4, momentum: 0.4, warm: { rural: .07, heartland: .05, suburb: .03 } },
        out: 'You are photographed carrying a generator. It is a cliché because it works.' },
      { label: 'Coordinate from the ops room', sub: 'Competent, invisible.',
        fx: { trust: 2, momentum: 0.1 },
        out: 'The response is genuinely good. Nobody notices, because competence is not a picture.' },
      { label: 'Send the deputy', sub: 'Protect your schedule.',
        fx: { trust: -2, momentum: -0.4, warm: { rural: -.04 } },
        out: 'The deputy says "we are doing everything we can" on a loop for two days. It becomes a slogan on a placard.' }
    ] },

  { id: 'byelection', tag: 'Party', w: .8, title: 'A seat falls vacant',
    text: '<p>A backbencher dies unexpectedly and, with horrible inevitability, the campaign is now about a by-election in the middle of a general election. His family have asked for the politics to wait a week.</p>',
    opts: [
      { label: 'Suspend campaigning there', sub: 'Respect the family.',
        fx: { trust: 3, momentum: -0.2, warm: { suburb: .02, rural: .02 } },
        out: 'Your opponents campaign anyway and win the news cycle. You lose the week and keep something harder to buy.' },
      { label: 'Campaign there hard', sub: 'Twenty-four hours, then back.',
        fx: { momentum: 0.4, trust: -3, warm: { heartland: .03 } },
        out: 'You win the by-election by nine hundred votes and lose a column in every paper that matters.' },
      { label: 'Make it about the deceased MP', sub: 'A speech on his record.',
        fx: { trust: 1, momentum: 0.3, warm: { heartland: .04, suburb: .03 } },
        out: 'You say his name correctly and often. It is decent politics and, for once, also decent.' }
    ] }
];

const DEBATE = [
  { q: 'First: the cost of living. One word — is the country better off than five years ago?',
    opts: [
      { label: '"No. And I\'ll tell you exactly why."', sub: 'Blunt, specific, numbers.', score: 2,
        fx: { warm: { heartland: .05, suburb: .05, youth: .03 }, trust: 2 },
        line: 'You name three prices. Granger names a feeling. Vale names an index. You win the round on specifics.' },
      { label: '"Better off in the long run, if we hold our nerve."', sub: 'Steady, governing, slightly grey.', score: 1,
        fx: { warm: { business: .05, suburb: .03 } },
        line: 'It is the answer a central bank would give. Nobody clips it, and nobody disagrees with it either.' },
      { label: '"That\'s the wrong question."', sub: 'Reframe. Risky.', score: 0,
        fx: { momentum: -.3, warm: { youth: .02, suburb: -.03 } },
        line: 'The moderator lets it go. Granger does not, and the exchange that follows consumes your entire answer.' }
    ] },
  { q: 'On immigration, your opponents both claim the system is broken. Is it?',
    opts: [
      { label: '"Yes — and here is the plan, with dates."', sub: 'Own it, operationalise it.', score: 2,
        fx: { trust: 3, warm: { suburb: .06, heartland: .04, business: .03 } },
        line: 'Dates, targets, a named minister. The studio audience visibly relaxes.' },
      { label: '"Broken by design, by people like my opponents."', sub: 'Attack.', score: 1,
        fx: { momentum: .4, warm: { heartland: .06, youth: -.04 }, trust: -2 },
        line: 'It lands with the room. It will be clipped without the next sentence, which was the fair one.' },
      { label: '"Let\'s not demonise people tonight."', sub: 'Moral high ground.', score: 1,
        fx: { trust: 2, warm: { youth: .06, public: .04, heartland: -.04 } },
        line: 'It is the right thing to say and it costs you the next question\'s airtime.' }
    ] },
  { q: 'Final question. If you lose, will you accept the result?',
    opts: [
      { label: '"Yes. Immediately. Without qualification."', sub: 'The only answer.', score: 2,
        fx: { trust: 4, momentum: .3, warm: { suburb: .05, business: .04, public: .04 } },
        line: 'Ten seconds. No notes. It is the moment of the night, and it is the moment because it should be unremarkable.' },
      { label: '"If the count is fair — and we\'ll be watching."', sub: 'Hedge.', score: 0,
        fx: { trust: -5, momentum: -.3, warm: { heartland: .02 } },
        line: 'The hedge is heard as a threat. Three front pages agree by morning.' },
      { label: '"I intend to win, so it won\'t arise."', sub: 'Dodge with charm.', score: 1,
        fx: { momentum: .2, trust: -1 },
        line: 'It gets a laugh. It does not get an answer, and the moderator asks it again.' }
    ] }
];
