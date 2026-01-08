'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import type { AssetMode } from '../../lib/asset-modes';

interface AssetModeContextValue {
   activeMode: AssetMode;
   setActiveMode: (mode: AssetMode) => void;
}

const AssetModeContext = createContext<AssetModeContextValue | null>(null);

export function AssetModeProvider({ children }: { children: React.ReactNode }) {
   const [activeMode, setActiveMode] = useState<AssetMode>('crypto');

   const value = useMemo(() => ({ activeMode, setActiveMode }), [activeMode]);

   return <AssetModeContext.Provider value={value}>{children}</AssetModeContext.Provider>;
}

export function useAssetMode() {
   const context = useContext(AssetModeContext);
   if (!context) {
      throw new Error('useAssetMode must be used within an AssetModeProvider');
   }
   return context;
}
