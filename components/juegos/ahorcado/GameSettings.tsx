'use client';

import { FormEvent, useState } from 'react';
import { AhorcadoSettings, ChooserMode, ContentMode, entriesFor, PenanceMode, penanceModeOf, playableThemes } from '@/lib/games/ahorcado/gameLogic';
import { DEFAULT_PENANCES, MAX_PENANCE_LENGTH, MAX_PENANCES, SOLO_PENANCES } from '@/lib/games/ahorcado/penances';
import { ALL_THEME_IDS, THEMES } from '@/lib/games/ahorcado/themes';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { OptionGroup } from '@/components/ui/OptionGroup';

const CONTENT_OPTIONS: { value: ContentMode; label: string }[] = [
  { value: 'mixto', label: 'Las dos' },
  { value: 'palabras', label: 'Palabras' },
  { value: 'frases', label: 'Frases' },
];
const CHOOSER_OPTIONS: { value: ChooserMode; label: string }[] = [
  { value: 'azar', label: '🎲 La app, al azar' },
  { value: 'jugador', label: '✍️ Un jugador, por turnos' },
];
const BOT_CHOOSER_OPTIONS: { value: ChooserMode; label: string }[] = [
  { value: 'azar', label: '🎲 La app, y competimos' },
  { value: 'jugador', label: '✍️ Una ronda cada uno' },
];
const EVEN_ROUND_OPTIONS = [4, 6, 8, 12].map((n) => ({ value: n, label: String(n) }));
const NO_LIMIT = { value: 0, label: 'Sin límite' };
const BOT_PENANCE_OPTIONS: { value: PenanceMode; label: string }[] = [
  { value: 'fallo', label: 'Si pincho el último globo' },
  { value: 'siempre', label: 'Siempre que pierda la ronda' },
  { value: 'no', label: 'Sin penitencias' },
];
const ROUND_OPTIONS = [3, 5, 8, 12].map((n) => ({ value: n, label: String(n) }));
const SECONDS_OPTIONS = [15, 30, 45, 60].map((n) => ({ value: n, label: `${n} s` }));

const PENANCE_OPTIONS: { value: PenanceMode; label: string }[] = [
  { value: 'fallo', label: 'Si nadie adivina' },
  { value: 'siempre', label: 'En todas las rondas' },
  { value: 'no', label: 'Sin penitencias' },
];

/** Lista de penitencias de la sala: quitar, añadir propias o volver a la original. */
function PenanceList({
  penances,
  original,
  onChange,
}: {
  penances: string[];
  original: string[];
  onChange: (penances: string[]) => void;
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const edited = penances.length !== original.length || penances.some((p, i) => p !== original[i]);

  function add(e: FormEvent) {
    e.preventDefault();
    const value = text.trim().replace(/\s+/g, ' ');
    if (!value) return;
    if (penances.some((p) => p.toLowerCase() === value.toLowerCase())) return setError('Esa ya está en la lista.');
    if (penances.length >= MAX_PENANCES) return setError(`La lista admite ${MAX_PENANCES} como máximo.`);
    onChange([value, ...penances]);
    setText('');
    setError('');
  }

  return (
    <details className="ah-penances">
      <summary>Ver y editar la lista ({penances.length})</summary>
      <form onSubmit={add} className="ah-penance-add">
        <Input
          aria-label="Nueva penitencia"
          placeholder="Escribe una penitencia"
          maxLength={MAX_PENANCE_LENGTH}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError('');
          }}
        />
        <Button type="submit" disabled={!text.trim()}>Añadir</Button>
      </form>
      {error && <p className="ah-error" role="alert">{error}</p>}
      {penances.length === 0 && <p className="ah-hint">La lista está vacía: no saldrá ninguna penitencia.</p>}
      <ul>
        {penances.map((p) => (
          <li key={p}>
            <span>{p}</span>
            <button type="button" aria-label={`Quitar: ${p}`} onClick={() => onChange(penances.filter((x) => x !== p))}>
              ×
            </button>
          </li>
        ))}
      </ul>
      {edited && (
        <button type="button" className="ah-link" style={{ paddingLeft: 0 }} onClick={() => onChange(original)}>
          Volver a la lista original
        </button>
      )}
    </details>
  );
}

/** Temas, contenido, rondas, tiempo y penitencias: igual en sala y contra el bot. */
export function GameSettings({
  settings,
  onChange,
  againstBot = false,
}: {
  settings: AhorcadoSettings;
  onChange: (patch: Partial<AhorcadoSettings>) => void;
  againstBot?: boolean;
}) {
  const playable = playableThemes(settings);
  const allOn = ALL_THEME_IDS.every((id) => settings.themes.includes(id));

  function toggleTheme(id: string) {
    const themes = settings.themes.includes(id) ? settings.themes.filter((t) => t !== id) : [...settings.themes, id];
    onChange({ themes });
  }

  return (
    <>
        <div className="ah-setting" role="group" aria-label="Temas">
          <div className="ah-setting-head">
            <span className="field-label">Temas ({playable.length})</span>
            <button type="button" className="ah-link" onClick={() => onChange({ themes: allOn ? [] : ALL_THEME_IDS })}>
              {allOn ? 'Quitar todos' : 'Elegir todos'}
            </button>
          </div>
          <div className="ah-options">
            {THEMES.map((t) => {
              const empty = entriesFor(t, settings.content).length === 0;
              const on = settings.themes.includes(t.id) && !empty;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={on ? 'ah-option is-on' : 'ah-option'}
                  aria-pressed={on}
                  disabled={empty}
                  title={empty ? 'Este tema solo tiene frases' : undefined}
                  onClick={() => toggleTheme(t.id)}
                >
                  {t.icon} {t.label}
                </button>
              );
            })}
          </div>
        </div>
        <OptionGroup label="Qué se adivina" options={CONTENT_OPTIONS} value={settings.content} onChange={(content) => onChange({ content })} />
        <OptionGroup label="Quién la elige" options={againstBot ? BOT_CHOOSER_OPTIONS : CHOOSER_OPTIONS} value={settings.chooser} onChange={(chooser) => onChange({ chooser })} />
        <OptionGroup label="Rondas" options={againstBot && settings.chooser === 'jugador' ? EVEN_ROUND_OPTIONS : ROUND_OPTIONS} value={settings.rounds_to_play} onChange={(rounds_to_play) => onChange({ rounds_to_play })} />
        <OptionGroup label="Tiempo por turno" options={againstBot ? [NO_LIMIT, ...SECONDS_OPTIONS] : SECONDS_OPTIONS} value={settings.turn_seconds} onChange={(turn_seconds) => onChange({ turn_seconds })} />
        <OptionGroup
          label="Penitencia para quien pierde la ronda"
          hint={
            againstBot
              ? undefined
              : 'Solo para una persona: quien pincha el último globo o, si se adivina, quien menos puntos hizo.'
          }
          options={againstBot ? BOT_PENANCE_OPTIONS : PENANCE_OPTIONS} value={penanceModeOf(settings)} onChange={(penance_mode) => onChange({ penance_mode })} />
        {penanceModeOf(settings) !== 'no' && (
          <PenanceList penances={settings.penances} original={againstBot ? SOLO_PENANCES : DEFAULT_PENANCES} onChange={(penances) => onChange({ penances })} />
        )}
    </>
  );
}
