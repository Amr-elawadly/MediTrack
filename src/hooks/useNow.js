import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

/**
 * Returns a Date synchronized with clock minute boundaries, screen focus, and
 * app foreground transitions so time-locked doses unlock automatically on time.
 */
export function useNow() {
  const [now, setNow] = useState(() => new Date());

  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
    }, [])
  );

  useEffect(() => {
    let timerId;
    const scheduleNextTick = () => {
      const msUntilNextMinute = 60000 - (Date.now() % 60000) + 50;
      timerId = setTimeout(() => {
        setNow(new Date());
        scheduleNextTick();
      }, msUntilNextMinute);
    };

    scheduleNextTick();

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNow(new Date());
      }
    });

    return () => {
      clearTimeout(timerId);
      sub.remove();
    };
  }, []);

  return now;
}
