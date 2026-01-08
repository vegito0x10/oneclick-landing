'use client';

import { AssetModeProvider } from './AssetModeContext';
import AssetCoreScene from './AssetCoreScene';
import { useRevealOnScroll } from '../../hooks/use-reveal-on-scroll';
import Link from 'next/link';
import Image from 'next/image';
import {
   COMMODITY_SNAPSHOT_AS_OF,
   ONE_CLICK_FLOW_URL,
   REAL_ESTATE_SNAPSHOT_AS_OF,
   commodityHighlights,
   cryptoHighlights,
   indexBenchmarks,
   realEstateHighlights,
   stockHighlights,
} from '../../lib/landing-data';

const formatPrice = (value: number | null, digits = 2): string => {
   if (value === null || !Number.isFinite(value)) return '—';
   return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
   }).format(value);
};

export default function LandingShell() {
   useRevealOnScroll();
   const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://tycn.io';
   const getStartedUrl = ONE_CLICK_FLOW_URL(siteUrl);

   return (
      <AssetModeProvider>
         <div className="landing">
            {/* The 3D Scene Background Layer */}
            <div className="asset-core-layer">
               <AssetCoreScene />
            </div>

            {/* The Webby Content Layer - Wrapped in AssetModeProvider to trigger scene changes via ScrollTrigger */}
            <main className="page">
               <header className="siteHeader">
                  <div className="container siteHeaderInner">
                     <Link href="/" className="brand" aria-label="TYCN home">
                        <span className="brandMark" aria-hidden="true" />
                        <span>TYCN</span>
                     </Link>

                     <nav className="nav" aria-label="Primary">
                        <a href="#crypto">Crypto</a>
                        <a href="#commodities">Commodities</a>
                        <a href="#stocks">Stocks</a>
                        <a href="#real-estate">Real Estate</a>
                        <a href="#one-click">One-click</a>
                     </nav>

                     <div className="headerCtas">
                        <a className="btn btnPrimary" href={getStartedUrl}>
                           Trade in one click
                        </a>
                     </div>
                  </div>
               </header>

               <section className="hero" id="top" data-testid="hero">
                  <div className="container heroGrid">
                     <div className="heroCopy">
                        <p className="eyebrow">
                           One-click access • Institutional-grade markets
                        </p>
                        <h1>One‑click access to crypto, stocks, commodities, and real estate.</h1>
                        <p className="heroLead">
                           Activate once, then trade with owner‑only withdrawals and clear risk context. The flow
                           stays the same across every market—one click in, one click to execute.
                        </p>
                        <div className="heroCtas" role="group" aria-label="Primary actions">
                           <a className="btn btnPrimary" href={getStartedUrl}>
                              Get started in one click
                           </a>
                        </div>
                        <p className="heroFinePrint">
                           Institutional-grade access with consumer‑grade simplicity. Disclosures shown at the
                           decision point.
                        </p>
                     </div>

                     <div className="heroPanel">
                        <div className="heroPanelHeader">
                           <span className="panelKicker">One‑click onboarding</span>
                           <span className="panelTag">Owner‑only withdrawals</span>
                        </div>
                        <div className="heroPanelBody">
                           <div className="step">
                              <div className="stepIndex">01</div>
                              <div>
                                 <div className="stepTitle">Connect & review</div>
                                 <div className="stepBody">One flow for every asset class.</div>
                              </div>
                           </div>
                           <div className="step">
                              <div className="stepIndex">02</div>
                              <div>
                                 <div className="stepTitle">Activate once</div>
                                 <div className="stepBody">Single signature, persistent access.</div>
                              </div>
                           </div>
                           <div className="step">
                              <div className="stepIndex">03</div>
                              <div>
                                 <div className="stepTitle">Trade instantly</div>
                                 <div className="stepBody">No per‑trade wallet popups.</div>
                              </div>
                           </div>
                        </div>
                        <div className="heroPanelFooter">
                           <div className="statBlock">
                              <span className="statValue">1</span>
                              <span className="statLabel">activation signature</span>
                           </div>
                           <div className="statBlock">
                              <span className="statValue">0</span>
                              <span className="statLabel">repeated popups</span>
                           </div>
                        </div>
                     </div>
                  </div>
               </section>

               <section className="section cryptoSection" id="crypto" data-testid="crypto-section">
                  <div className="container">
                     <div className="sectionHeader">
                        <div>
                           <p className="sectionKicker">Crypto Perpetuals</p>
                           <h2>One‑click trading for the most recognized tokens.</h2>
                           <p className="sectionLead">
                              A premium, focused set of perpetuals with official logos and a consistent one‑click
                              flow.
                           </p>
                        </div>
                        <a className="btn btnPrimary" href={getStartedUrl}>
                           Trade in one click
                        </a>
                     </div>
                  </div>
                  <div className="carousel" aria-label="Crypto trading carousel">
                     <div className="carouselTrack">
                        {[...cryptoHighlights, ...cryptoHighlights].map((asset, idx) => (
                           <div className="carouselCard" key={`${asset.symbol}-${idx}`}>
                              <div className="carouselLogo">
                                 <Image src={asset.image} alt={`${asset.name} logo`} width={44} height={44} />
                                 <span className="carouselSymbol">{asset.symbol}</span>
                              </div>
                              <div className="carouselTitle">{asset.action}</div>
                              <div className="carouselBody">{asset.description}</div>
                           </div>
                        ))}
                     </div>
                  </div>
               </section>

               <section
                  className="section macroSection"
                  id="commodities"
                  data-testid="commodities-section"
               >
                  <div className="container">
                     <div className="sectionHeader">
                        <div>
                           <p className="sectionKicker">Commodities & Macro</p>
                           <h2>Invest in the assets that move the real economy.</h2>
                           <p className="sectionLead">
                              Corporate‑grade presentation with conservative pricing snapshots. As of{' '}
                              {COMMODITY_SNAPSHOT_AS_OF}.
                           </p>
                        </div>
                        <a className="btn btnPrimary" href={getStartedUrl}>
                           Invest in one click
                        </a>
                     </div>

                     <div className="macroGrid">
                        {commodityHighlights.map((asset) => (
                           <div className="macroCard" key={asset.symbol}>
                              <div className="macroCardHeader">
                                 <Image src={asset.image} alt={`${asset.symbol} icon`} width={36} height={36} />
                                 <span className="macroSymbol">{asset.symbol}</span>
                              </div>
                              <div className="macroTitle">{asset.title}</div>
                              <div className="macroPrice">
                                 {formatPrice(asset.price)} <span>/{asset.unit}</span>
                              </div>
                              <div className="macroNote">{asset.note}</div>
                           </div>
                        ))}
                     </div>

                     <div className="macroBenchmarks">
                        {indexBenchmarks.map((index) => (
                           <div className="benchmark" key={index.symbol}>
                              <Image src={index.image} alt={`${index.title} icon`} width={28} height={28} />
                              <div>
                                 <div className="benchmarkTitle">{index.title}</div>
                                 <div className="benchmarkNote">{index.note}</div>
                              </div>
                           </div>
                        ))}
                     </div>
                  </div>
               </section>

               <section className="section stocksSection" id="stocks" data-testid="stocks-section">
                  <div className="container">
                     <div className="sectionHeader">
                        <div>
                           <p className="sectionKicker">Stocks</p>
                           <h2>Household‑name equities with one‑click precision.</h2>
                           <p className="sectionLead">
                              Curated large‑cap exposure—simple, sober, and built for long‑term confidence.
                           </p>
                        </div>
                        <a className="btn btnPrimary" href={getStartedUrl}>
                           Invest in one click
                        </a>
                     </div>

                     <div className="stocksGrid">
                        {stockHighlights.map((stock) => (
                           <div className="stockCard" key={stock.title}>
                              <div className="stockLogos">
                                 {stock.images ? (
                                    stock.images.map((image, index) => (
                                       <Image
                                          key={`${stock.title}-${index}`}
                                          src={image}
                                          alt={`${stock.title} logo`}
                                          width={32}
                                          height={32}
                                       />
                                    ))
                                 ) : stock.image ? (
                                    <Image src={stock.image} alt={`${stock.title} logo`} width={36} height={36} />
                                 ) : null}
                              </div>
                              <div className="stockTitle">{stock.title}</div>
                              <div className="stockSymbol">{stock.symbol}</div>
                              <div className="stockNote">{stock.note}</div>
                           </div>
                        ))}
                     </div>
                  </div>
               </section>

               <section
                  className="section realEstateSection"
                  id="real-estate"
                  data-testid="real-estate-section"
               >
                  <div className="container">
                     <div className="sectionHeader">
                        <div>
                           <p className="sectionKicker">Real Estate</p>
                           <h2>Invest in these homes—with real property photos.</h2>
                           <p className="sectionLead">
                              Every image is a real residence. Parcl index pricing is surfaced clearly. One‑click
                              access, optional leverage, no guesswork.
                           </p>
                        </div>
                        <a className="btn btnPrimary" href={getStartedUrl}>
                           Invest in one click
                        </a>
                     </div>

                     <div className="realEstateGrid">
                        {realEstateHighlights.map((market) => (
                           <div className="realEstateCard" key={market.symbol}>
                              <div className="realEstateImage">
                                 <Image
                                    src={market.image}
                                    alt={`${market.name} property photo`}
                                    fill
                                    sizes="(min-width: 1200px) 25vw, (min-width: 900px) 33vw, 100vw"
                                 />
                              </div>
                              <div className="realEstateBody">
                                 <div className="realEstateTitle">{market.name}</div>
                                 <div className="realEstateTag">{market.tagline}</div>
                                 <div className="realEstateMetric">
                                    {formatPrice(market.pricePerSqFt, 2)} <span>/sq ft</span>
                                 </div>
                                 <div className="realEstateMetricNote">
                                    {market.metricLabel} • As of {REAL_ESTATE_SNAPSHOT_AS_OF}
                                 </div>
                              </div>
                           </div>
                        ))}
                     </div>
                  </div>
               </section>

               <section className="section oneClickSection" id="one-click" data-testid="one-click-section">
                  <div className="container oneClickGrid">
                     <div>
                        <p className="sectionKicker">One‑click activation</p>
                        <h2>One flow. One click. Every market.</h2>
                        <p className="sectionLead">
                           Onboarding stays consistent across crypto, stocks, commodities, and real estate. You
                           activate once, then execute with speed and clarity.
                        </p>
                        <a className="btn btnPrimary" href={getStartedUrl}>
                           Start in one click
                        </a>
                     </div>
                     <div className="oneClickPanel">
                        <div className="oneClickTile">
                           <div className="tileLabel">Activation</div>
                           <div className="tileValue">Single signature</div>
                           <div className="tileBody">One consent event to unlock trading.</div>
                        </div>
                        <div className="oneClickTile">
                           <div className="tileLabel">Execution</div>
                           <div className="tileValue">No repeat popups</div>
                           <div className="tileBody">Trade with institutional cadence.</div>
                        </div>
                        <div className="oneClickTile">
                           <div className="tileLabel">Withdrawals</div>
                           <div className="tileValue">Owner‑only</div>
                           <div className="tileBody">Control stays with the owner wallet.</div>
                        </div>
                     </div>
                  </div>
               </section>

               <section className="finalCta" data-testid="final-cta">
                  <div className="container finalCtaInner">
                     <div>
                        <h2>Trade, invest, and access real assets in one click.</h2>
                        <p>
                           The institutional standard of market access with the consumer simplicity you expect.
                        </p>
                     </div>
                     <a className="btn btnPrimary" href={getStartedUrl}>
                        Enter in one click
                     </a>
                  </div>
               </section>

               <section className="disclosures" id="disclosures">
                  <div className="container">
                     <h3>Risks & disclosures</h3>
                     <p>
                        Perpetual futures are risky and can lead to rapid losses. This page is informational and
                        does not constitute financial advice. Availability may be restricted by jurisdiction and
                        venue policies.
                     </p>
                  </div>
               </section>

               <footer className="foot">
                  <div className="container footInner">
                     <div>
                        <strong>TYCN</strong> — one‑click access with owner‑only withdrawals.
                     </div>
                     <div className="footLinks" aria-label="Footer">
                        <a href="#top">Top</a>
                        <a href="#crypto">Crypto</a>
                        <a href="#commodities">Commodities</a>
                        <a href="#stocks">Stocks</a>
                        <a href="#real-estate">Real estate</a>
                     </div>
                  </div>
               </footer>
            </main>
         </div>
      </AssetModeProvider>
   );
}
