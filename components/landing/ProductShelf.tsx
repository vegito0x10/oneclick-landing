'use client';

import { ASSET_MODES } from '../../lib/asset-modes';
import { useAssetMode } from './AssetModeContext';

export default function ProductShelf() {
   const { activeMode, setActiveMode } = useAssetMode();

   return (
      <div className="products-grid" role="tablist" aria-label="Markets">
         {ASSET_MODES.map((mode) => (
            <button
               key={mode.id}
               type="button"
               className={`product-card ${activeMode === mode.id ? 'is-active' : ''}`}
               onClick={() => {
                  setActiveMode(mode.id);
               }}
               role="tab"
               aria-selected={activeMode === mode.id}
            >
               <div className="product-card__header">
                  <span className="product-card__title">{mode.label}</span>
                  <span className="product-card__chip">One click</span>
               </div>
               <p className="product-card__desc">{mode.description}</p>
               <p className="product-card__highlight">{mode.highlight}</p>
            </button>
         ))}
      </div>
   );
}
