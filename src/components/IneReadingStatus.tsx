"use client";

import { useEffect, useRef, useState } from "react";

export function IneReadingStatus({ active }: { active: boolean }) {
  const [dots, setDots] = useState(1);
  const [percent, setPercent] = useState(0);
  const goingUp = useRef(true);

  useEffect(() => {
    if (!active) {
      setDots(1);
      goingUp.current = true;
      setPercent(0);
      return;
    }

    setPercent(6);
    const dotsTimer = window.setInterval(() => {
      setDots((current) => {
        if (goingUp.current) {
          if (current >= 3) {
            goingUp.current = false;
            return 2;
          }
          return current + 1;
        }
        goingUp.current = true;
        return 3;
      });
    }, 420);

    const percentTimer = window.setInterval(() => {
      setPercent((current) => {
        if (current >= 94) return current;
        if (current < 35) return current + 5;
        if (current < 70) return current + 3;
        return current + 1;
      });
    }, 380);

    return () => {
      window.clearInterval(dotsTimer);
      window.clearInterval(percentTimer);
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    document.body.classList.add("ine-reading");
    return () => document.body.classList.remove("ine-reading");
  }, [active]);

  if (!active) return null;

  return (
    <div className="space-y-2" role="status" aria-live="polite">
      <p className="text-sm font-medium text-verde-oscuro">
        Leyendo tu INE. Espera unos momentos{".".repeat(dots)}
      </p>
      <div className="h-2.5 overflow-hidden rounded-full bg-emerald-100">
        <div className="ine-progress-bar h-full rounded-full bg-verde" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-xs font-semibold text-verde-oscuro">{percent}% de avance</p>
    </div>
  );
}
