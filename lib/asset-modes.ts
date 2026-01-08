export type AssetMode =
   | 'crypto'
   | 'stocks'
   | 'real_estate'
   | 'gold'
   | 'oil'
   | 'indices'
   | 'prediction';

export interface AssetModeDefinition {
   id: AssetMode;
   label: string;
   description: string;
   highlight: string;
}

export const ASSET_MODES: AssetModeDefinition[] = [
   {
      id: 'crypto',
      label: 'Crypto',
      description: 'Trade the majors without needing chain knowledge.',
      highlight: 'Always on, always liquid.',
   },
   {
      id: 'stocks',
      label: 'Stocks',
      description: 'Global equities with instant execution.',
      highlight: 'AAPL to TSLA in seconds.',
   },
   {
      id: 'real_estate',
      label: 'Real estate',
      description: 'Access property markets in bite-size lots.',
      highlight: 'Buy space, not paperwork.',
   },
   {
      id: 'gold',
      label: 'Gold',
      description: 'Hard assets for defensive moves.',
      highlight: 'Protected exposure, always on.',
   },
   {
      id: 'oil',
      label: 'Oil',
      description: 'Macro moves without futures complexity.',
      highlight: 'Energy exposure in one tap.',
   },
   {
      id: 'indices',
      label: 'Indices',
      description: 'Broad market baskets in a single position.',
      highlight: 'Instant diversification.',
   },
   {
      id: 'prediction',
      label: 'Prediction',
      description: 'Yes/no markets for real-world outcomes.',
      highlight: 'Simple outcomes, clear odds.',
   },
];
