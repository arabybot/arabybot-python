import { useEffect, useState } from 'react';

/** The present moment, renewed at every full second or minute */
export function useNow(step: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: number;
    const wait = () => {
      timer = window.setTimeout(
        () => {
          setNow(new Date());
          wait();
        },
        step - (Date.now() % step) + 5
      );
    };
    wait();
    return () => window.clearTimeout(timer);
  }, [step]);
  return now;
}
