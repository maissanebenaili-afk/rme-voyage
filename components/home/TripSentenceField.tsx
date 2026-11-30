'use client';

import { useId, useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { parseTripSentence, type TripSentence } from '@/lib/tripSentence';
import { trackFunnelEvent } from '@/lib/partnerTracking';
import { useHomeText } from '@/lib/LanguageContext';

/**
 * « Ou décrivez votre voyage » : une phrase suffit. Si elle se lit comme un
 * trajet, les champs se remplissent et le calcul démarre ; sinon la phrase est
 * confiée à Hadak (l'assistant IA), qui comprend aussi la darija et l'arabe.
 * Mesure anonyme : seulement « compris » ou « confié à Hadak », jamais la phrase.
 */
export default function TripSentenceField({ onApply }: { onApply: (trip: TripSentence) => void }) {
  const h = useHomeText();
  const id = useId();
  const [value, setValue] = useState('');
  const [status, setStatus] = useState<{ kind: 'understood'; trip: TripSentence } | { kind: 'asking' } | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = value.trim();
    if (!text) return;
    const trip = parseTripSentence(text);
    if (trip) {
      setStatus({ kind: 'understood', trip });
      trackFunnelEvent({ event: 'hadak_next_action', placement: 'trip_sentence', data: { action: 'understood', has_date: Boolean(trip.date) } });
      onApply(trip);
      return;
    }
    setStatus({ kind: 'asking' });
    trackFunnelEvent({ event: 'hadak_next_action', placement: 'trip_sentence', data: { action: 'ask_hadak' } });
    window.dispatchEvent(new CustomEvent('hadak:open-with-message', { detail: text }));
  }

  return (
    <form onSubmit={submit} className="mt-6">
      <label htmlFor={id} className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-white/70">
        <Sparkles size={13} aria-hidden="true" className="text-[#fde68a]" />
        {h.sentenceLabel}
      </label>
      <div className="flex items-center gap-2 rounded-2xl bg-white/10 p-1.5 ring-1 ring-white/15 backdrop-blur focus-within:ring-2 focus-within:ring-[#f59e0b]">
        <input
          id={id}
          type="text"
          value={value}
          maxLength={200}
          onChange={(e) => { setValue(e.target.value); setStatus(null); }}
          placeholder={h.sentencePlaceholder}
          autoComplete="off"
          enterKeyHint="go"
          className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-base font-semibold text-white placeholder:text-white/50 focus:outline-none"
        />
        <button
          type="submit"
          className="gloss-amber min-h-11 shrink-0 rounded-xl bg-[#f59e0b] px-4 text-sm font-extrabold text-[#0f1f3d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {h.sentenceButton}
        </button>
      </div>
      <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm font-semibold text-[#fde68a]">
        {status?.kind === 'understood' && `${h.sentenceUnderstood} : ${status.trip.from} → ${status.trip.to}${status.trip.date ? ` · ${status.trip.date}` : ''}`}
        {status?.kind === 'asking' && h.sentenceAsking}
      </p>
    </form>
  );
}
