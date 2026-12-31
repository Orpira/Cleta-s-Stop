'use client';

import { FormEvent, useMemo, useState } from 'react';
import { AhorcadoSettings, MAX_TEXT_LENGTH, playableThemes, suggestionsFor, validateCustomText } from '@/lib/games/ahorcado/gameLogic';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

// ---------------------------------------------------------------
// Quien pone la palabra: tema → sugerencias del banco o una propia
// ---------------------------------------------------------------
export function ChooseText({
  settings,
  used,
  busy,
  intro = 'Te toca elegir. Que no te vean la pantalla.',
  onChoose,
}: {
  settings: AhorcadoSettings;
  used: string[];
  busy: boolean;
  intro?: string;
  onChoose: (themeId: string, text: string) => void;
}) {
  const themes = playableThemes(settings);
  const [themeId, setThemeId] = useState(themes[0]?.id || '');
  const [shuffle, setShuffle] = useState(0);
  const [selected, setSelected] = useState('');
  const [custom, setCustom] = useState('');
  const [error, setError] = useState('');
  const suggestions = useMemo(
    () => suggestionsFor(themeId, settings.content, used, 6),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [themeId, settings.content, shuffle]
  );

  function submit(e: FormEvent) {
    e.preventDefault();
    if (custom.trim()) {
      const checked = validateCustomText(custom);
      if ('error' in checked) return setError(checked.error);
      const isPhrase = checked.text.includes(' ');
      if (settings.content === 'palabras' && isPhrase) return setError('En esta partida se juega con una sola palabra.');
      if (settings.content === 'frases' && !isPhrase) return setError('En esta partida se juega con frases: escribe al menos dos palabras.');
      return onChoose(themeId, checked.text);
    }
    if (selected) onChoose(themeId, selected);
  }

  return (
    <form onSubmit={submit}>
      <p className="subtitle">{intro}</p>

      <div className="ah-setting" role="group" aria-label="Tema">
        <span className="field-label">Tema</span>
        <div className="ah-options">
          {themes.map((t) => (
            <button
              key={t.id}
              type="button"
              className={t.id === themeId ? 'ah-option is-on' : 'ah-option'}
              aria-pressed={t.id === themeId}
              onClick={() => {
                setThemeId(t.id);
                setSelected('');
              }}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ah-setting" role="group" aria-label="Sugerencias">
        <div className="ah-setting-head">
          <span className="field-label">Elige una</span>
          <button
            type="button"
            className="ah-link"
            onClick={() => {
              setShuffle((n) => n + 1);
              setSelected('');
            }}
          >
            Ver otras
          </button>
        </div>
        <div className="ah-suggestions">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              className={s === selected && !custom.trim() ? 'ah-suggestion is-on' : 'ah-suggestion'}
              aria-pressed={s === selected && !custom.trim()}
              onClick={() => {
                setSelected(s);
                setCustom('');
                setError('');
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="ah-setting">
        <label className="field-label" htmlFor="ah-custom">O escribe la tuya sobre ese tema</label>
        <Input
          id="ah-custom"
          value={custom}
          maxLength={MAX_TEXT_LENGTH}
          autoComplete="off"
          onChange={(e) => {
            setCustom(e.target.value);
            setError('');
          }}
        />
        {error && <p className="ah-error" role="alert">{error}</p>}
      </div>

      <Button type="submit" variant="stop" style={{ width: '100%' }} disabled={busy || (!selected && !custom.trim())}>
        Que empiecen a adivinar
      </Button>
    </form>
  );
}
