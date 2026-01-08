'use client';

import { useEffect, useRef, useState } from 'react';

interface CountUpProps {
   value: number;
   suffix?: string;
   duration?: number;
}

export default function CountUp({ value, suffix = '', duration = 1200 }: CountUpProps) {
   const [displayValue, setDisplayValue] = useState(0);
   const nodeRef = useRef<HTMLSpanElement | null>(null);

   useEffect(() => {
      const node = nodeRef.current;
      if (!node) return;

      let frame = 0;
      const totalFrames = Math.max(Math.round((duration / 1000) * 60), 1);

      const animate = () => {
         frame += 1;
         const progress = Math.min(frame / totalFrames, 1);
         setDisplayValue(Math.round(value * progress));
         if (progress < 1) {
            requestAnimationFrame(animate);
         }
      };

      const observer = new IntersectionObserver(
         (entries) => {
            for (const entry of entries) {
               if (!entry.isIntersecting) continue;
               observer.disconnect();
               requestAnimationFrame(animate);
               break;
            }
         },
         { threshold: 0.3 }
      );

      observer.observe(node);

      return () => {
         observer.disconnect();
      };
   }, [duration, value]);

   return (
      <span ref={nodeRef}>
         {displayValue.toLocaleString()} {suffix}
      </span>
   );
}
