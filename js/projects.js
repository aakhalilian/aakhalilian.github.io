// Everything you'd normally edit lives in this file.

export const SITE = {
  name: 'aakhalilian',
  hillSign: 'AAKHALILIAN', // the letters on the hill, 12 or fewer looks best
  city: 'Costa Commit',
  github: 'https://github.com/aakhalilian',
  analytics: 'G-HEBMKCPSR0', // your Google Analytics measurement ID. While this is empty, nothing is measured
};

// Where people find you. photo: a square picture in the img folder. As long as that file isn't there, the card shows your initials
export const PROFILES = [
  { label: 'GitHub', handle: 'aakhalilian', url: SITE.github, photo: 'img/profile-github.webp' },
  { label: 'LinkedIn', handle: 'Amir Khalilian', url: 'https://www.linkedin.com/in/amir-khalilian-41976a113/', photo: 'img/profile-linkedin.webp' },
  { label: 'X', handle: '@aakhalilian', url: 'https://x.com/aakhalilian', photo: 'img/profile-x.webp' },
];

// Each project becomes a building with a neon sign, a stop on the map and a
// row in the list view. Up to 8 projects fit in the city; extras still show in the list.
//   look        the design of its signs in the city: arcade, sunset, icing, flower, cloud, circuit or badge (js/brands.js). Leave it out for plain neon in its color
//   logo        a picture for on the signs, see-through around the logo
//   demo, code  leave '' to hide the button
//   links       more buttons, each with a label and a url
//   banner      a picture in the img folder, twice as wide as it is high (1200 x 600). Leave it out for no picture. alt: what it shows, for people who can't see it
//   repo        'owner/name' adds live stars, language and last push from GitHub
export const PROJECTS = [
  {
    slug: 'two-key-snake',
    name: 'Two-key snake',
    tagline: 'A snake game you play with two keys, then train a small neural network to play for you.',
    body: [
      'Steer with the left and right arrows, then hand over. The network starts out moving at random and learns from nothing but rewards: plus ten for an apple, minus ten for a crash. A few hundred games later it finds its own way around the board, and you can watch the signals run through it as it picks each move.',
      'The network, the backpropagation and the deep Q-learning are written from scratch in plain JavaScript, with no libraries, and the code is commented so you can read how it works.',
    ],
    tags: ['JavaScript', 'Neural network', 'Reinforcement learning'],
    banner: 'img/banner-two-key-snake.webp', alt: 'The trained network playing: the snake on the left, the network choosing its next move on the right',
    demo: 'https://aakhalilian.github.io/snake-2d/', code: 'https://github.com/aakhalilian/snake-2d', repo: 'aakhalilian/snake-2d',
    look: 'arcade',
    color: '#ff4f6d',
  },
  {
    slug: 'costa-commit',
    name: 'Costa Commit',
    tagline: 'The city you are in right now: a portfolio you can drive around, right in the browser.',
    body: [
      'Each project is a building with its name in neon. On the way there are hills, a beach, an airport and a drawbridge, traffic and people on the pavements, day, night and weather, ten hidden coins, four super cars to find and a police force that notices how you drive.',
      'It is plain JavaScript and three.js, with no game engine and no build step. The city is built by code when the page opens, and the graphics adjust to the machine they run on, from a phone to a big graphics card.',
    ],
    tags: ['JavaScript', 'three.js', 'WebGL'],
    banner: 'img/banner-costa-commit.webp', alt: 'A yellow sports car on a street in Costa Commit at night, between lit shops and palm trees',
    demo: '', code: 'https://github.com/aakhalilian/aakhalilian.github.io', repo: 'aakhalilian/aakhalilian.github.io',
    look: 'sunset',
    color: '#35d0ff',
  },
  {
    slug: 'cakeclub',
    name: 'CakeClub',
    tagline: 'A personal finance app for iPhone. I was the tech lead and acting CTO, leading product and engineering.',
    body: [
      'CakeClub shows you where your money stands and helps you plan what to do with it. I owned the architecture and the technical decisions, wrote specs, ran hiring and set the engineering standards for a small team. Together we built transaction sync, recurring payments, net worth, and an AI chatbot that can take actions once you confirm them.',
      'The app is written in SwiftUI, with a Java Spring Boot backend on AWS EKS and PostgreSQL. Plaid brings in the financial data, and Maestro runs the end-to-end tests.',
      'I also moved the team to spec-driven, agent-driven development. In the workflow I created, AI agents turned feature requests and designs into requirements, specs and Linear tickets, then supported developers through implementation and pull request review, backed by test coverage gates and evidence standards for every pull request. It worked in both directions: stakeholder input flowed into the specs, and technical trade-offs came back as clear decisions in plain language.',
    ],
    tags: ['SwiftUI', 'Spring Boot', 'AWS', 'PostgreSQL', 'Plaid', 'AI agents'],
    banner: 'img/banner-cakeclub.webp', alt: 'The CakeClub website: the headline Find New Sources of Cash Flow to Save or Spend, next to the app on a phone',
    demo: '', code: '', repo: '',
    links: [{ label: 'Visit the website', url: 'https://www.cakeclubapp.com/' }, { label: 'App Store', url: 'https://apps.apple.com/us/app/cakeclub-personal-finance-app/id6736371248' }],
    look: 'icing', logo: 'img/logo-cakeclub.webp',
    color: '#ff8fb3',
  },
  {
    slug: 'loata',
    name: 'Loata',
    tagline: 'A mobile app that turns your notes and documents into a knowledge base you can ask questions. Now in maintenance mode.',
    body: [
      'Loata is short for Learning Orchestrator for Adaptive Text Analysis. You write notes and upload documents, and it reads them, picks out things like dates and appointments, and answers your questions in a chat that shows which of your files the answer came from.',
      'The project is in maintenance mode: it is still online, but no new features are being added.',
    ],
    tags: ['Mobile app', 'AI chat', 'Document search', 'GPT-4o', 'Gemini'],
    banner: 'img/banner-loata.webp', alt: 'The Loata website next to the app on a phone, where the chat answers a question from saved documents',
    demo: '', code: '', repo: '',
    links: [{ label: 'Visit the website', url: 'https://www.loata.ai/' }, { label: 'App Store', url: 'https://apps.apple.com/us/app/loata-ai-notes-file-search/id6737245155' }],
    look: 'flower', logo: 'img/logo-loata.webp',
    color: '#5bb8ea',
  },
  {
    slug: 'dreamograph',
    name: 'Dreamograph',
    tagline: 'A dream journal that reads each dream through five schools of psychology. I was co-founder and CEO.',
    body: [
      'Say a dream out loud or type it before it fades. Dreamograph reads it in five ways, Freudian, Jungian, Gestalt, cognitive and neuroscience, and keeps each reading separate, so you decide what it means to you. Over time it shows the feelings, places, symbols and people that keep coming back, and you can ask it follow-up questions about a dream or turn one into a picture.',
      'As co-founder and CEO, I spent more of my time overseeing and managing the work than building it myself.',
    ],
    tags: ['Mobile app', 'AI', 'Psychology', 'Leadership'],
    banner: 'img/banner-dreamograph.webp', alt: 'The Dreamograph website: the headline A closer look at last night\'s dream, next to a head made of glowing nerve cells',
    demo: '', code: '', repo: '',
    links: [{ label: 'Visit the website', url: 'https://www.dreamographapp.com/' }],
    look: 'cloud', logo: 'img/logo-dreamograph.webp',
    color: '#ff9466',
  },
  {
    slug: 'fusionize',
    name: 'Fusionize',
    tagline: 'An open-source engine that runs business processes where AI agents and people work together.',
    body: [
      'You describe a workflow in YAML or as a Kubernetes resource, and Fusionize runs it across many machines. Each step can be done by a person, an AI model or another system. AI is a full member of the process: it can make decisions, take actions and ask a person to step in.',
      'It is built with Java 21, Spring Boot and Spring AI. Every step is driven by events and travels over RabbitMQ, so the work can spread out and survive failures. MongoDB keeps the state and Keycloak handles who may do what. I write most of the code, and it is free to use under the Apache 2.0 license.',
    ],
    tags: ['Java', 'Spring Boot', 'Spring AI', 'RabbitMQ', 'MongoDB', 'Open source'],
    banner: 'img/banner-fusionize.webp', alt: 'The Fusionize website: Where AI Agents Meet Business Processes, next to a glowing blue network',
    demo: '', code: 'https://github.com/project-fusionize/fusionize-orchestrator', repo: 'project-fusionize/fusionize-orchestrator',
    links: [{ label: 'Visit the website', url: 'https://www.fusionize.dev/' }, { label: 'Read the docs', url: 'https://fusionize-docs.vercel.app/' }],
    look: 'circuit', logo: 'img/logo-fusionize.webp',
    color: '#b39bff',
  },
];

// Blue signs: not projects, but worth a stop.
//   name is on the sign in the city, title (if there is one) on the card. profiles: the cards with your pictures, below the text
export const PLACES = [
  {
    slug: 'about',
    name: 'About me',
    title: 'Amir Khalilian',
    tagline: 'I\'m a technology leader and entrepreneur driven by curiosity, ambitious ideas, and a passion for building things that matter. Above all, I\'m a lifelong learner, independent thinker, and family man.',
    body: [
      'I enjoy tinkering with ideas, putting fun side projects together, experimenting with new technology, and occasionally getting lost in a good video game. I\'m also a big fan of movies, especially those that leave you thinking long after the credits roll.',
      'When I\'m not working or geeking out over something new, you\'ll probably find me spending time with my family, enjoying a good conversation, or simply finding new ways to have fun. Life is about more than work, after all!',
      'Send me a message on LinkedIn or X, or have a look at my code on GitHub.',
    ],
    profiles: PROFILES,
    look: 'badge', logo: 'img/profile-x.webp',
    color: '#6fb1ff',
  },
];
