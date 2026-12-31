// What people in the city say. Add names, personalities, questions and answers here.
//   {time} {weather} {name} {job} are filled in when the line is spoken.

export const NAMES = {
  man: ['Theo', 'Rafael', 'Kenji', 'Omar', 'Lukas', 'Dev', 'Mateo', 'Sam', 'Idris', 'Pavel', 'Arash', 'Noel', 'Hugo', 'Tunde', 'Milo', 'Ravi'],
  woman: ['Ines', 'Amara', 'Yuki', 'Leila', 'Sofia', 'Priya', 'Nora', 'Camille', 'Zoe', 'Hana', 'Marisol', 'Dalia', 'Freya', 'Mina', 'Chidi', 'Vera'],
  oldman: ['Walter', 'Giorgio', 'Hassan', 'Ernst', 'Desmond', 'Kazuo', 'Emil', 'Bernard'],
  oldwoman: ['Marta', 'Edith', 'Rosa', 'Parvin', 'Ingrid', 'Beatriz', 'Olga', 'June'],
};

// tone: which set of answers they give. voice: how the language model is told to sound.
export const PEOPLE = {
  young: [
    { job: 'barista at the Cold Start Diner', tone: 'sunny', voice: 'cheerful and chatty', work: 'I pour coffee until people compile. Refills are recursive.' },
    { job: 'front-end painter', tone: 'dreamy', voice: 'dreamy and poetic', work: 'I paint shop windows. Nobody notices until one is two pixels off.' },
    { job: 'night-shift tester', tone: 'dry', voice: 'dry and deadpan', work: 'I walk into walls for a living. This one is solid. So is that one.' },
    { job: 'cloud gardener', tone: 'dreamy', voice: 'calm and dreamy', work: 'I prune clouds. If you skip a week, the bill gets enormous.' },
    { job: 'on-call engineer', tone: 'grumpy', voice: 'tired and grumpy but kind', work: 'I carry a phone that hates me. It rings when I sit down.' },
    { job: 'delivery planner', tone: 'sunny', voice: 'upbeat and quick', work: 'I tell vans where to go. They have opinions, I have a spreadsheet.' },
    { job: 'cache attendant', tone: 'dry', voice: 'dry and sarcastic', work: 'People leave things with me and ask for them back faster than before.' },
    { job: 'surf instructor on Null Beach', tone: 'sunny', voice: 'laid-back and friendly', work: 'I teach people to stand on water. Undefined behaviour, mostly.' },
    { job: 'traffic light operator', tone: 'grumpy', voice: 'grumpy and precise', work: 'Red, green, red, green. And still they ask me what I do all day.' },
  ],
  old: [
    { job: 'retired mainframe engineer', tone: 'wise', voice: 'old, patient and a little wistful', work: 'Retired. I kept a machine running for thirty years. It still sends me a card.' },
    { job: 'keeper of the Deprecated Pier', tone: 'grumpy', voice: 'old and grumpy but kind', work: 'I look after the pier. They have been about to remove it since version two.' },
    { job: 'former code archaeologist', tone: 'wise', voice: 'old, curious and gentle', work: 'I used to dig up old code. Some of the comments were still warm.' },
    { job: 'chess player in Fork Park', tone: 'dry', voice: 'old and drily funny', work: 'I play chess in the park. I am eleven moves from winning since spring.' },
  ],
  // at the airport: travellers, the people behind the desks, and the ones in orange
  trip: [
    { job: 'traveller on standby', tone: 'sunny', voice: 'cheerful and patient', work: 'I am waiting for a seat. I have been in the queue since the queue was empty.' },
    { job: 'conference speaker', tone: 'dry', voice: 'dry and a little jet-lagged', work: 'I fly somewhere, say "it depends" for forty minutes, and fly home.' },
    { job: 'remote worker', tone: 'dreamy', voice: 'dreamy and unhurried', work: 'I work from wherever the socket is. Today the socket is at gate two.' },
    { job: 'visitor with a missing suitcase', tone: 'grumpy', voice: 'tired and grumpy but kind', work: 'My bag went to production without me. Nobody reviewed that.' },
    { job: 'collector of boarding passes', tone: 'wise', voice: 'patient and well-travelled', work: 'I keep every boarding pass. They all expired. The trips did not.' },
  ],
  desk: [
    { job: 'check-in agent', tone: 'sunny', voice: 'cheerful and precise', work: 'I check people in. A short message about what you packed is appreciated.' },
    { job: 'lost baggage collector', tone: 'dry', voice: 'dry and deadpan', work: 'I find bags nobody points to any more, and I free the space.' },
    { job: 'gate keeper', tone: 'grumpy', voice: 'strict and grumpy but fair', work: 'No pass, no merge. It is a simple gate.' },
  ],
  crew: [
    { job: 'ramp marshaller', tone: 'dry', voice: 'dry and calm', work: 'I wave two sticks and forty tons do as I say. It never worked on my team.' },
    { job: 'baggage loader', tone: 'grumpy', voice: 'grumpy and strong', work: 'Last in, first out. That is a stack, and it is hard on the back.' },
    { job: 'aircraft mechanic', tone: 'wise', voice: 'careful and patient', work: 'I test before every release. Up there, nobody can roll back.' },
    { job: 'refueller', tone: 'sunny', voice: 'upbeat and quick', work: 'I fill the tanks. Never ship on empty.' },
  ],
  // on the docks
  dock: [
    { job: 'dock worker', tone: 'grumpy', voice: 'grumpy and strong', work: 'I move containers. They all worked fine on the other dock.' },
    { job: 'harbour pilot', tone: 'wise', voice: 'calm and a little salty', work: 'I bring boats in through the narrow part. Slow is smooth, smooth is merged.' },
    { job: 'boat painter', tone: 'dreamy', voice: 'dreamy and poetic', work: 'I paint hulls. The sea reviews my work every winter, and rejects it.' },
    { job: 'sailor between two trips', tone: 'sunny', voice: 'cheerful and full of stories', work: 'I sail. When the wind drops I call it a scheduled outage.' },
    { job: 'marina attendant', tone: 'dry', voice: 'dry and observant', work: 'I look after the ropes. A loose end here is a real loose end.' },
  ],
};

export const GREET = {
  sunny: ['Hey! Good {time}! Love the jacket.', 'Hi there! You look like someone with a side project.', 'Hello! First time in Costa Commit? It grows on you.', 'Oh, hi! Perfect timing, I was just refactoring my lunch plans.', 'Good {time}, friend! Everything is green today. Well, most of the lights.'],
  grumpy: ['Mm. {time}.', 'Yes? Make it quick, I have a meeting about meetings.', 'If this is about the noise, it was like that when I got here.', 'Hello. There, I said it.', 'Oh good, a person. I was hoping for a bus.'],
  dry: ['Hello. This is me being friendly.', 'Good {time}. Allegedly.', 'You found me. No coin for that one.', 'Hi. I would shake your hand, but we have not agreed on a protocol.', 'Ah. Input.'],
  dreamy: ['Oh... hello. I was watching the light move.', 'Good {time}. Can you smell the sea from here?', 'Hi. The hills look painted today, don\'t they?', 'Hello, you. The city is humming in a nice key.', 'Hey. I was just counting windows. I lost count, happily.'],
  wise: ['Good {time}. Slow down a moment, the city will wait.', 'Hello there. You have the look of someone going somewhere.', 'Well, hello. Nobody stops to talk any more. I like you already.', 'Good {time} to you. Mind the kerb, it has seen things.', 'Hello, friend. Tell me it works on more than your machine.'],
};
// Said instead when something about the moment is worth a remark
export const MOMENT = {
  again: ['You again! I kept your place in the conversation.', 'Back so soon? I must be well documented.', 'Hello again. Same bench, same opinions.'],
  busted: ['Weren\'t you the one the Code Police rolled back? No judgement.', 'I saw that arrest. Very clean commit on their side.'],
  phones: ['Sorry, were you listening to something? Good {time}.', 'Nice headphones. I will speak in subtitles.'],
  night: ['Up late? Same. The bugs come out at night.', 'Good evening. The neon does most of the talking at this hour.'],
  rain: ['Lovely weather for ducks and background jobs.', 'You are getting wet. I feel I should mention it.'],
  storm: ['Quite a storm! Somebody upstairs is force pushing.', 'If the lights go out, stay calm and save your work.'],
  snow: ['Snow! The whole city is on a clean branch.', 'Careful, the pavement froze. Try restarting it.'],
  fog: ['Is somebody there? Ah. The draw distance is terrible today.'],
  done: ['You are the one who visited every project! The whole street is talking.'],
};

// free: small talk the language model may answer in its own words. Everything else is a fact, so it always comes from here.
export const TOPICS = [
  { id: 'living', free: true, ask: ['What is it like living here?', 'Do you like this city?', 'How is life in this city?'], answer: {
    sunny: ['Best place I know. The sea is close and the build is almost always green.', 'I came for a weekend and never merged back.'], grumpy: ['Loud by day, neon by night. I would not live anywhere else, and that annoys me.', 'It was better before the last update. It always was.'],
    dry: ['The rent is reasonable. They charge by the pixel.', 'It is a grid with ambitions.'], dreamy: ['It feels like someone drew it on a good day and never wanted to stop.', 'In the evening the whole street glows. I forget what I went out for.'], wise: ['I have seen three frameworks come and go here. The sea is still the sea.', 'A city is like old code. Be kind to it, and it keeps working.'] } },
  { id: 'work', free: true, ask: ['What do you do all day?', 'What do you do for a living?'], answer: null },
  { id: 'weather', free: true, ask: ['What do you make of this weather?', 'Is it always like this?'], answer: {
    clear: ['Not a cloud worth mentioning. Somebody closed all the tickets.', 'Clear sky, long shadows. Go and stand somewhere nice.'], cloudy: ['Overcast. The sky is still loading.', 'Grey, but soft. Good light for looking at buildings.'], rain: ['Rain makes the streets shine like a demo. Worth getting wet for.', 'It rains, the road reflects, everyone drives worse. Mind yourself.'],
    storm: ['That thunder is getting closer. I would drive something heavy today.', 'Storm like this, I trust nothing that is not tied down.'], fog: ['You can\'t see the next block, so the next block has to trust you.', 'Fog. It hides the far end of town, and some of my mistakes.'], snow: ['Snow in a beach town. Nobody filed that as a bug, so here we are.', 'Pretty, and slippery. Like most shortcuts.'] } },
  { id: 'code', free: true, ask: ['Tabs or spaces?', 'Any advice for a developer?', 'What is the secret to good code?'], answer: {
    sunny: ['Whatever the file already uses! Peace is a feature.', 'Ship something small today. Future you gets to be proud.'], grumpy: ['Tabs. Spaces. Neither has ever fixed my deadline.', 'Read the error message. All of it. That\'s the secret.'], dry: ['Yes.', 'Delete some. That is usually the good part.'], dreamy: ['The space between things matters most. In code too.', 'Name things as if a friend will read them at night.'], wise: ['Write it so you can leave it. One day you will.', 'I have regretted clever code. I have never regretted a clear name.'] } },
  { id: 'food', free: true, ask: ['Where do you eat around here?', 'Is the diner any good?'], answer: {
    sunny: ['The Cold Start Diner! Slow for the first minute, then wonderful.', 'Anything from the ice cream truck. If you hear it, follow it.'], grumpy: ['Cold Start Diner. The first coffee takes forever. The second is fine.', 'At home. The portions compile.'], dry: ['The diner. Order the stack, it comes with an overflow.', 'I eat cookies. I accept all of them.'], dreamy: ['On the pier, at sunset, whatever is warm.', 'The café with the red umbrellas. I go for the shade.'], wise: ['The diner has not changed its menu in years. That is a compliment.', 'Soup, on a bench, in Fork Park. Bring bread for the pigeons.'] } },
  { id: 'dream', free: true, ask: ['Seen any bugs lately?', 'Has anything strange happened today?'], answer: {
    sunny: ['A parked car hopped a little this morning. We all just waved.', 'I met someone who walks round the same block all day. Oh wait, that\'s me.'], grumpy: ['A yellow sports car. Everywhere. Knocking over my bins.', 'Someone hit a hydrant again. I had just dried my shoes.'], dry: ['I have walked round this block four hundred times. No comment.', 'Not bugs. Features with no owner.'], dreamy: ['For a second all the lights turned green. Nobody moved. It was beautiful.', 'The clouds repeated themselves. I didn\'t mind.'], wise: ['Strange is only a thing you have not read the history of.', 'I once jumped clean over a car without meaning to. At my age.'] } },
  { id: 'sights', ask: ['Is there anything worth seeing around here?', 'Where should I go next?', 'Which way to the next project?'], answer: 'place' },
  { id: 'coins', ask: ['Have you heard about the hidden coins?', 'What are those coins people talk about?'], answer: 'coin' },
  { id: 'police', ask: ['Are the Code Police any good?', 'Any trouble with the police around here?'], answer: {
    sunny: ['They only chase what they actually see. Drive nicely and they wave!', 'They never leave their cars. I think it\'s the seat heating.'], grumpy: ['Hit something hard in front of them and you will find out.', 'Two stars and you still have a chance. Five, and you have a fan club.', 'They ram first and review later. Keep out of their sight.'], dry: ['Lose sight of them for a while and they close the ticket.', 'Very thorough. They once booked a cyclist for a memory leak.'], dreamy: ['Red and blue on wet streets... lovely, as long as it\'s not for you.', 'They look for you where they last saw you. So be somewhere else.', 'Five stars look lovely on a hotel. On you, not so much.'], wise: ['Take a car that is not yours and they come. Take a bicycle and nobody minds.', 'When your engine starts to smoke, friend, it is already over. Pull in.'] } },
  { id: 'cars', ask: ['What do you think of the traffic?', 'Which car should I drive?'], answer: {
    sunny: ['Try one with nitro! The Hotfix GT has it. Hold Shift and hold on.', 'Take a bicycle along the beach. Shift makes you pedal harder.'], grumpy: ['Too many cars, all of them in front of mine.', 'Something heavy. A bus always wins the argument.'], dry: ['Any of them. They are all unlocked, which says a lot about this town.', 'Something you can afford to repair. Pressing R is free, for now.'], dreamy: ['A motorbike, at dusk. Lean and let the street turn around you.', 'The old classics float. You don\'t drive them, you suggest things to them.'], wise: ['A car remembers every knock you give it. Drive it like you will need it tomorrow.', 'Brake before the corner, not in it. That goes for most things.'] } },
];
// How each tone points the way. {place} {where} {hint}
export const WAY = {
  sunny: ['Oh, go and see {place}! It\'s {where}.', '{place}, for sure. It\'s {where}, you can\'t miss the sign.'], grumpy: ['{place}. It\'s {where}. Follow the big green sign like everyone else.', 'If you must: {place}, {where}. Tell them nobody sent you.'],
  dry: ['{place} is {where}. I hear it has walls and everything.', 'There is {place}, {where}. Five out of five, would exit again.'], dreamy: ['{place}... {where}. Take the slow way, the light is better.', 'Follow the glow to {place}. It\'s {where}.'], wise: ['You will want {place}. It\'s {where}. Take your time over it, someone did.', '{place} is {where}. Good work is worth the drive.'],
};
export const HINT = ['They say one hangs in the air off the beach ramp. You would need some speed.', 'Walk to the very end of the Deprecated Pier. Trust me.', 'Look for the fountain in Fork Park. Get your feet wet.', 'There is a ramp at the docks in Port 8080. One is floating past the end of it.', 'Follow the dirt track up The Greenfield, all the way to the windmill.',
  'When Breakpoint Bridge opens for a boat, most people wait. The ones who jump see something shiny halfway.', 'Drive out to Heartbeat Lighthouse and walk round to the side that faces the sea. Mind the cliff.', 'Upstream Harbor, Dock 2. Leave the car and walk to the very end, past all the boats.', 'Everybody at Shell Script Plaza looks up at the crab. Hardly anybody looks underneath.', 'At /home/admin, up at the top of Root Access Estates, the garage opens for anyone. The car is not the only thing in there.'];
export const ALL_DONE = ['You have been everywhere already! Then the pier at sunset, just for yourself.', 'Nothing left on the map for you. Try the Hotfix Run, against the clock.'];
export const NO_COINS = ['You have all ten! That explains what you drive.'];

/* ---------- typed questions ---------- */
// Things people know for certain. The first match wins, so nobody makes up a direction or a rule.
//   way: real directions, coin: a real hint, name, work, weather: their own answer, about, contact: directions to that stop
// Keep them narrow: anything that matches nothing is small talk, and small talk is allowed to be made up
export const FACTS = [
  { when: /\bcontact (details?|info\w*|form|page|office)\b|\b(how|where|can|could|want|like|need)\b.*\b(contact|e-?mail|hire|reach) (you|him|her|them|the (owner|developer|creator|author))\b|\b(for hire|hiring|get in touch|e-?mail address)\b/i, say: 'contact' },
  { when: /\b(who (made|built|created|owns|designed|runs)|creator|portfolio|(the|this) (developer|owner)|resume|cv)\b/i, say: 'about' },
  { when: /^(?!.*\b(crypto|meme|flip|flipping|toss|bit)[ -]?(a |the )?coins?\b)(?!.*\bcoin (toss|flip)\b).*\bcoins?\b/i, say: 'coin' },
  { when: /^(?!.*\b(movie|film|rock|pop|tv|porn|super|shooting|football|rising)[ -]?stars?\b)(?!.*\b(sky|tonight|at night|star (wars|trek|signs?))\b)(?=.*\bstars?\b).*(\b(wanted|police|cops?|pursuit|chase)\b|\bstars?\b.*\b(mean|level)\b|\b(get rid of|lose|losing|drop|how many|which|what are|why|have|got|get) (do i have |i have |the |these |those |my |any |more |\w+ )?stars?\b)/i, say: ['Those stars mean the Code Police want you. One star is two cars, five stars is every car they have.', 'The more stars, the more patrol cars. Stay out of their sight and the stars go away.'] },
  { when: /\b(police(?! station)|cops?|arrest(ed)?|patrol|busted|wanted (level|status|list)|(am|are|be|being|get|gets|getting|got|i|you) wanted\W*$)\b/i, say: ['They only act on what they see. Break their line of sight for a while and they give up.', 'Steal a car or crash hard in front of a patrol car and they come after you. Out of sight, out of cache.'] },
  { when: /\b(nitro|boost(er)?)\b(?! of)/i, say: ['The sports cars have it: coupes, roadsters and muscle cars. Hold Shift and let it refill in between.'], tap: ['The sports cars have it: coupes, roadsters and muscle cars. Hold the Nitro button and let it refill in between.'] },
  { when: /^(?!.*\b(human|what|which|your|my|rat|arms) race\b)(?!.*\brace condition)(?!.*\bracing (heart|thoughts))(?!.*\b(heart|mind)\b).*\b(rac(e|es|ing)|checkpoints?)\b/i, say: ['Pull up next to a sports car and press E, most of them cannot resist. For a run against the clock, look for the brown sign on Ocean Boulevard.'], tap: ['Pull up next to a sports car and tap the yellow button, most of them cannot resist. For a run against the clock, look for the brown sign.'] },
  { when: /\b(repair|fix|broken|damaged?|wreck(ed)?|smok(e|es|ing))\b.*\b(car|vehicle|truck|bus|bike|engine)\b|\b(car|vehicle|truck|bus|bike|engine)\b.*\b(repair|fix|broken|damaged?|wreck(ed)?|smok(e|es|ing))\b|^how (do|can) i (repair|fix)( it| this)?\W*$/i, say: ['R puts a car back together and on the road. Not while the police are after you, though.'], tap: ['The Repair button puts a car back together and on the road. Not while the police are after you, though.'] },
  { when: /\bgarages?\b/i, say: ['Up in Root Access Estates some of the garages open for anyone. Press E at the door. They leave the keys in, it is that kind of street.', 'Four people up in Root Access Estates own something you will never see parked on a street. The garages are not even locked.'], tap: ['Up in Root Access Estates some of the garages open for anyone. Tap the yellow button at the door. They leave the keys in.', 'Four people up in Root Access Estates own something you will never see parked on a street. The garages are not even locked.'] },
  { when: /\b(windmill|greenfield)\b/i, say: ['Take the dirt track in the north-west, over the Greenfield. The windmill is at the top. Bring something with grip.'] },
  { when: /^(?!.*\byour?\b.*\b(like|love|enjoy|listen|play|favou?rite)\b).*\b(radio|music|headphones|(change|switch|next|which|other|what) (the )?stations?)\b/i, say: ['Q changes the station. On foot you will want your headphones on, the locals are sensitive.'], tap: ['The Radio button changes the station. On foot you will want your headphones on, the locals are sensitive.'] },
  { when: /\b(weather|rain(ing)?|snow(ing)?|storm|forecast)\b/i, say: 'weather' },
  { when: /\b(your name|who are you|call you)\b/i, say: 'name' },
  { when: /\byour (job|work)\b|\bdo for (a living|work)\b|\bwhat do you do( all day| here| around here)?\W*$/i, say: 'work' },
  { when: /\b((i'?m|am i|i am|we'?re|we are) lost|which way|directions|next (stop|project|exit)|show me around|take me (somewhere|anywhere)|where (should|can|do|could) (i|we) (go|drive|start|visit)( next| now| first| from here)?\W*$|what (should|can|is there to) (i |we )?(see|visit|do)( next| now| first|( around)? here| in town)?\W*$|where to( next| now)?\W*$|(a|the) map\b|^(?!.*\b(your|favou?rite|like|made|think)\b).*\b(where|find|get to|see|visit|nearest|closest|show|any|other|more)\b.*\b(projects?|stops?|exits?)\b)/i, say: 'way' },
];
// Places without a sign of their own. People can still point the way. at: x, z (no x: straight ahead of you)
export const PLACE = /\b(where|which way|how (do|can|could|would) (i|we) (get|go|find)|way to|take me|show me|how far|directions?)\b/i;
export const SPOTS = [
  { when: /\b(ferris|big) wheel\b/i, name: 'The big wheel', at: [28, 340] }, { when: /\bpier\b/i, name: 'The Deprecated Pier', at: [0, 300] }, { when: /\b(beach|sea|ocean|sand|swim)\b/i, name: 'Null Beach', at: [null, 285] }, { when: /\bpark\b(?! my|ing)/i, name: 'Fork Park', at: [-36, 72] },
  { when: /\b(runtime|square)\b/i, name: 'Runtime Square', at: 'square' }, { when: /\b(harbou?r|marina|boats?|west side)\b/i, name: 'Upstream Harbor', at: [-650, -66] }, { when: /\b(draw)?bridge\b/i, name: 'Breakpoint Bridge', at: [-394, -252] }, { when: /\b(lighthouse|cape)\b/i, name: 'Heartbeat Lighthouse', at: [-893, -548] }, { when: /\b(estates?|villas?|mansions?|rich (people|part))\b/i, name: 'Root Access Estates', at: [400, -420] }, { when: /\b(crab|statue|sculpture|plaza|shell script|landmark)\b/i, name: 'Shell Script Plaza', at: [321, -231] }, { when: /\b(port|docks?)\b/i, name: 'Port 8080', at: [252, 72] }, { when: /\b(downtown|city cent(er|re))\b/i, name: 'Downtown Main', at: [108, -108] },
];
export const POINT = ['{place} is {where}. Nothing here is far, that is the best part.', '{place}? That\'s {where}. No sign for it, but you will know it when you see it.', '{place}, you mean. It\'s {where}.'];
// When the language model has nothing useful to say
export const DODGE = {
  sunny: ['Ooh, good question! Ask me again after my coffee has compiled.', 'I have no idea, and I am at peace with that!', 'Let me get back to you. I say that to everyone, and I mean it.'],
  dreamy: ['Some questions are better left running in the background.', 'I had the answer once. The tide took it.', 'Hm. The gulls would know.'],
  dry: ['That is outside my scope. Most things are.', 'I would answer, but then I would have to maintain it.', 'Undefined. Next question.'],
  grumpy: ['Do I look like documentation?', 'Put it in a ticket. I will ignore it there.', 'No idea. And I was having such a quiet day.'],
  wise: ['In my day we left a comment about that. Nobody read it.', 'Ah. You learn to live without knowing that one.', 'I forget the answer, but I remember it was longer than the question.'],
};
