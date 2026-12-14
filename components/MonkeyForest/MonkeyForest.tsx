'use client';

import { useCallback, useRef, useState } from 'react';
import { mountForest, type ForestHandle } from './scene';
import type { ForestWord, MonkeyProfile } from './words';

type Card = { monkey: MonkeyProfile; word: ForestWord };

export function MonkeyForest() {
  const handle = useRef<ForestHandle | null>(null);
  const [card, setCard] = useState<Card | null>(null);
  const [learned, setLearned] = useState<string[]>([]);
  const [eaten, setEaten] = useState(0);
  const [night, setNight] = useState(false);

  // The scene lives as long as its container: a ref callback mounts it and
  // returns the cleanup (React 19), so no effect has to watch for it.
  const stage = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    handle.current = mountForest(el, {
      onWord: (monkey, word) => {
        setCard({ monkey, word });
        setLearned((prev) => (prev.includes(word.en) ? prev : [...prev, word.en]));
      },
      onBananaEaten: () => setEaten((n) => n + 1),
    });
    return () => {
      handle.current?.dispose();
      handle.current = null;
    };
  }, []);

  const toggleNight = () => {
    const next = !night;
    setNight(next);
    handle.current?.setNight(next);
  };

  return (
    <div className="relative w-full h-[calc(100vh-180px)] min-h-[520px] rounded-3xl overflow-hidden shadow-xl bg-sky-200">
      <div ref={stage} className="absolute inset-0" />

      <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto rounded-2xl bg-white/85 backdrop-blur px-4 py-3 shadow max-w-sm">
          <h2 className="text-2xl font-bold text-gray-900">Обезьяний лес</h2>
          <p className="text-sm text-gray-700 mt-1">
            Кликните по обезьяне — она скажет слово по-английски. Кликните по земле — бросьте банан.
            Тяните пальцем или мышью, чтобы облететь лес.
          </p>
        </div>
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="rounded-2xl bg-white/85 backdrop-blur px-4 py-2 shadow text-sm text-gray-800">
            <div>
              Бананов съедено: <b data-testid="bananas-eaten">{eaten}</b>
            </div>
            <div>
              Слов выучено: <b data-testid="words-learned">{learned.length}</b>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleNight}
            className="rounded-full bg-gray-900 text-white px-5 py-2 text-sm font-medium shadow hover:bg-gray-700 transition-colors"
          >
            {night ? 'День' : 'Ночь'}
          </button>
        </div>
      </div>

      {card && (
        <div
          role="status"
          className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[min(92%,440px)] rounded-3xl bg-white/95 backdrop-blur px-6 py-5 shadow-2xl"
        >
          <div className="text-xs uppercase tracking-wide text-gray-500">{card.monkey.name} говорит</div>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-blue-700">{card.word.en.toUpperCase()}</span>
            <span className="text-lg text-gray-700">— {card.word.ru}</span>
          </div>
          <p className="mt-2 text-gray-600 italic">{card.word.example}</p>
        </div>
      )}
    </div>
  );
}
