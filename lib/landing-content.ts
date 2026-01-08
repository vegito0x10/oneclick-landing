export const NAV_ITEMS = [
   { id: 'hero', label: 'Home' },
   { id: 'products', label: 'Products' },
   { id: 'real-estate', label: 'Real estate' },
   { id: 'terminal', label: 'Terminal' },
   { id: 'portfolio', label: 'Portfolio' },
   { id: 'security', label: 'Security' },
   { id: 'faq', label: 'FAQ' },
] as const;

export const TRUST_MARKS = ['TradingView', 'Drift', 'Parcl', 'WalletConnect'];

export const FAQ_ITEMS = [
   {
      question: 'Do I need to know anything about chains or wallets?',
      answer:
         'No. TYCN abstracts the rails so you can focus on the market you want. Deposit once and trade without handling network mechanics.',
   },
   {
      question: 'Is real estate exposure actually tied to properties?',
      answer:
         'Yes. Parcl pricing comes from real-world property data, so you can move with housing markets while staying liquid.',
   },
   {
      question: 'What happens if a market is paused or illiquid?',
      answer:
         'TYCN routes your order to the deepest venue and shows clear execution quality before you confirm.',
   },
   {
      question: 'How fast is onboarding?',
      answer:
         'Most users are trading in under two minutes. We pre-fill defaults and guide every step.',
   },
];
