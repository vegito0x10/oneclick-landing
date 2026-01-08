'use client';

import { useEffect, useState } from 'react';

export function useScrollProgress() {
   const [progress, setProgress] = useState(0);

   useEffect(() => {
      const handleScroll = () => {
         const total = document.documentElement.scrollHeight - window.innerHeight;
         const current = window.scrollY;
         const nextProgress = total > 0 ? current / total : 0;
         setProgress(Math.min(Math.max(nextProgress, 0), 1));
      };

      handleScroll();
      window.addEventListener('scroll', handleScroll, { passive: true });
      window.addEventListener('resize', handleScroll);

      return () => {
         window.removeEventListener('scroll', handleScroll);
         window.removeEventListener('resize', handleScroll);
      };
   }, []);

   return progress;
}
