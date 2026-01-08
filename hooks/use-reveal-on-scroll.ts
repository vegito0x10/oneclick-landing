'use client';

import { useEffect } from 'react';

export function useRevealOnScroll() {
   useEffect(() => {
      const elements = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
      if (elements.length === 0) return;

      const observer = new IntersectionObserver(
         (entries) => {
            for (const entry of entries) {
               if (entry.isIntersecting) {
                  entry.target.classList.add('is-visible');
                  observer.unobserve(entry.target);
               }
            }
         },
         {
            rootMargin: '0px 0px -10% 0px',
            threshold: 0.2,
         }
      );

      for (const element of elements) {
         observer.observe(element);
      }

      return () => {
         observer.disconnect();
      };
   }, []);
}
