import realEstateMetrics from './real-estate-metrics.json';

export const ONE_CLICK_FLOW_URL = (siteUrl: string): string =>
  `${siteUrl.replace(/\/$/, '')}/perps?modal=auth&from=landing`;

export const COMMODITY_SNAPSHOT_AS_OF = 'Jan 2, 2026';

export const cryptoHighlights = [
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    action: 'Trade Bitcoin',
    description: 'Institutional liquidity. One-click execution.',
    image: '/assets/asset-images/crypto/btc.png',
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    action: 'Trade Ethereum',
    description: 'Global price discovery with a single activation.',
    image: '/assets/asset-images/crypto/eth.png',
  },
  {
    symbol: 'DOGE',
    name: 'Dogecoin',
    action: 'Trade Dogecoin',
    description: 'Most recognized memecoin, treated seriously.',
    image: '/assets/asset-images/crypto/doge.png',
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    action: 'Trade Solana',
    description: 'High-velocity markets with one-click control.',
    image: '/assets/asset-images/crypto/sol.png',
  },
  {
    symbol: 'ZEC',
    name: 'Zcash',
    action: 'Trade Privacy',
    description: 'Privacy-class exposure with clear risk controls.',
    image: '/assets/asset-images/crypto/zec.png',
  },
];

export const commodityHighlights = [
  {
    title: 'Invest in Gold',
    symbol: 'XAU',
    price: 4372.35,
    unit: 'oz',
    note: 'Spot price snapshot',
    image: '/assets/asset-images/commodities/xau.svg',
  },
  {
    title: 'Invest in Oil',
    symbol: 'WTI',
    price: 57.43,
    unit: 'bbl',
    note: 'WTI spot snapshot',
    image: '/assets/asset-images/commodities/wti.svg',
  },
];

export const indexBenchmarks = [
  {
    title: 'S&P 500',
    symbol: 'SPY',
    note: 'Large-cap US benchmark',
    image: '/assets/asset-images/indices/spy.png',
  },
  {
    title: 'Nasdaq 100',
    symbol: 'QQQ',
    note: 'Tech-weighted benchmark',
    image: '/assets/asset-images/indices/qqq.png',
  },
];

export interface StockHighlight {
  title: string;
  symbol: string;
  note: string;
  image?: string;
  images?: string[];
}

export const stockHighlights: StockHighlight[] = [
  {
    title: 'Invest in Tesla',
    symbol: 'TSLA',
    note: 'Electric vehicles and energy',
    image: '/assets/asset-images/stocks/tsla.png',
  },
  {
    title: 'Invest in Apple',
    symbol: 'AAPL',
    note: 'Consumer hardware and services',
    image: '/assets/asset-images/stocks/aapl.png',
  },
  {
    title: 'Invest in Nvidia',
    symbol: 'NVDA',
    note: 'AI infrastructure and compute',
    image: '/assets/asset-images/stocks/nvda.png',
  },
  {
    title: 'Invest in Electricity',
    symbol: 'TSLA · NVDA',
    note: 'Power, mobility, and compute',
    images: ['/assets/asset-images/stocks/tsla.png', '/assets/asset-images/stocks/nvda.png'],
  },
  {
    title: 'Invest in Microsoft',
    symbol: 'MSFT',
    note: 'Enterprise cloud and productivity',
    image: '/assets/asset-images/stocks/msft.png',
  },
];

const REAL_ESTATE_IMAGE_BY_SYMBOL: Record<string, string> = {
  'NY-NYC': '/assets/asset-images/real-estate/ny-nyc.jpg',
  'CA-SF': '/assets/asset-images/real-estate/ca-sf.jpg',
  'TX-AUS': '/assets/asset-images/real-estate/tx-aus.jpg',
  'CA-LA': '/assets/asset-images/real-estate/ca-la.jpg',
  'NY-BRK': '/assets/asset-images/real-estate/ny-brk.jpg',
  'FL-MIA': '/assets/asset-images/real-estate/fl-mia.png',
};

const REAL_ESTATE_TAGLINE_BY_SYMBOL: Record<string, string> = {
  'NY-NYC': 'Manhattan core supply',
  'CA-SF': 'Prime coastal inventory',
  'TX-AUS': 'High-growth housing corridor',
  'CA-LA': 'Luxury and multifamily mix',
  'NY-BRK': 'Brooklyn brownstone demand',
  'FL-MIA': 'Global second-home demand',
};

const formatAsOf = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Latest';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const REAL_ESTATE_SNAPSHOT_AS_OF = formatAsOf(realEstateMetrics.asOf);

export const realEstateHighlights = realEstateMetrics.markets.map((market) => ({
  ...market,
  image: REAL_ESTATE_IMAGE_BY_SYMBOL[market.symbol],
  tagline: REAL_ESTATE_TAGLINE_BY_SYMBOL[market.symbol],
  metricLabel: 'Parcl index $/sq ft',
}));

export type RealEstateHighlight = (typeof realEstateHighlights)[number];
