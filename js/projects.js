// Everything you'd normally edit lives in this file.
// Anything marked "Placeholder" is waiting for your real text.

export const SITE = {
  name: 'aakhalilian',
  hillSign: 'AAKHALILIAN', // the letters on the hill, 12 or fewer looks best
  city: 'Costa Commit',
  github: 'https://github.com/aakhalilian',
};

// Each project becomes a building with a neon sign, a stop on the map and a
// row in the list view. Up to 8 projects fit in the city; extras still show in the list.
//   demo, code  leave '' to hide the button
//   repo        'owner/name' adds live stars, language and last push from GitHub
export const PROJECTS = [
  {
    slug: 'project-one',
    name: 'Project One',
    tagline: 'Placeholder: one line on what it does and who it is for.',
    body: ['Placeholder: the problem, what you built, and what happened when people used it. Two or three sentences is plenty.'],
    tags: ['TypeScript', 'Web'],
    demo: '', code: '', repo: '',
    color: '#ff4f6d',
  },
  {
    slug: 'project-two',
    name: 'Project Two',
    tagline: 'Placeholder: one line on what it does and who it is for.',
    body: ['Placeholder: the problem, what you built, and what happened when people used it.'],
    tags: ['Python', 'API'],
    demo: '', code: '', repo: '',
    color: '#35d0ff',
  },
  {
    slug: 'project-three',
    name: 'Project Three',
    tagline: 'Placeholder: one line on what it does and who it is for.',
    body: ['Placeholder: the problem, what you built, and what happened when people used it.'],
    tags: ['Mobile'],
    demo: '', code: '', repo: '',
    color: '#ffb224',
  },
  {
    slug: 'project-four',
    name: 'Project Four',
    tagline: 'Placeholder: one line on what it does and who it is for.',
    body: ['Placeholder: the problem, what you built, and what happened when people used it.'],
    tags: ['Infrastructure'],
    demo: '', code: '', repo: '',
    color: '#5cf08a',
  },
  {
    slug: 'project-five',
    name: 'Project Five',
    tagline: 'Placeholder: one line on what it does and who it is for.',
    body: ['Placeholder: the problem, what you built, and what happened when people used it.'],
    tags: ['Design'],
    demo: '', code: '', repo: '',
    color: '#ff7ae0',
  },
  {
    slug: 'project-six',
    name: 'Project Six',
    tagline: 'Placeholder: one line on what it does and who it is for.',
    body: ['Placeholder: the problem, what you built, and what happened when people used it.'],
    tags: ['Experiment'],
    demo: '', code: '', repo: '',
    color: '#b39bff',
  },
];

// Blue signs: not projects, but worth a stop.
export const PLACES = [
  {
    slug: 'about',
    name: 'About me',
    tagline: 'Placeholder: who you are in one line.',
    body: ['Placeholder: what you work on, what you care about, and what you would like people to contact you about.'],
    links: [],
    color: '#6fb1ff',
  },
  {
    slug: 'contact',
    name: 'Contact',
    tagline: 'The quickest way to reach me.',
    body: ['Placeholder: add an email address or social links here.'],
    links: [{ label: 'GitHub profile', url: SITE.github }],
    color: '#6fb1ff',
  },
];
