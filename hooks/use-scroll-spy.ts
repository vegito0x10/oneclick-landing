'use client';

import { useEffect, useState } from 'react';

export function useScrollSpy(sectionIds: string[]) {
   const [activeId, setActiveId] = useState(sectionIds[0] ?? '');

   useEffect(() => {
      if (sectionIds.length === 0) return;

      const sections = sectionIds
         .map((id) => document.querySelector<HTMLElement>(`#${id}`))
         .filter((section): section is HTMLElement => section !== null);

      if (sections.length === 0) return;

      const observer = new IntersectionObserver(
         (entries) => {
            for (const entry of entries) {
               if (entry.isIntersecting) {
                  setActiveId(entry.target.id);
               }
            }
         },
         {
            rootMargin: '-40% 0px -45% 0px',
            threshold: 0.2,
         }
      );

      for (const section of sections) {
         observer.observe(section);
      }

      return () => {
         observer.disconnect();
      };
   }, [sectionIds]);

   return activeId;
}
