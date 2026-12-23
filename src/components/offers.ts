// The four ways in: one list for the home section and the Services panel in the header.
export const offers = [
  { key: 'sprint', href: '/services/sprint/', nav: 'Sprint', name: 'Sprint, 15 working days', value: 'One team’s work, taken on by a crew of AI agents.' },
  { key: 'chief-ai-officer', href: '/services/chief-ai-officer/', nav: 'Chief AI Officer', name: 'Chief AI Officer', value: 'I work with you two days a month.' },
  { key: 'due-diligence', href: '/services/due-diligence/', nav: 'Due diligence', name: 'Due diligence', value: 'Know whether the AI is real before you invest.' },
  { key: 'security', href: '/security/', nav: 'Security', name: 'Security fixes and training', value: 'Every fix needs your yes.' },
] as const;
export type Current = (typeof offers)[number]['key'] | 'about';
