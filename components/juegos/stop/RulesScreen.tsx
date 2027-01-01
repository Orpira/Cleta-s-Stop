'use client';

import { Button } from '@/components/ui/Button';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { DEFAULT_STOP_RULES, describeRules, StopRules } from '@/lib/games/stop/rules';
import { ValidationMode } from '@/lib/games/shared/wordGameLogic';

const STRIKE = [
  { value: 'tachar' as const, label: 'Se tachan' },
  { value: 'votar' as const, label: 'Se decide al revisar' },
];

const VALIDATION: { value: ValidationMode; label: string }[] = [
  { value: 'vote', label: 'Votación entre jugadores' },
  { value: 'host', label: 'El anfitrión' },
  { value: 'auto_nonempty', label: 'Automático' },
];

/** Paso previo a cada partida: el anfitrión fija qué vale y qué no. */
export function RulesScreen({
  rules,
  validationMode,
  playerCount,
  onRules,
  onValidation,
  onBack,
  onStart,
}: {
  rules: StopRules;
  validationMode: ValidationMode;
  playerCount: number;
  onRules: (patch: Partial<StopRules>) => void;
  onValidation: (mode: ValidationMode) => void;
  onBack: () => void;
  onStart: () => void;
}) {
  const needsMorePlayers = validationMode === 'vote' && playerCount < 2;
  const isDefault = (Object.keys(DEFAULT_STOP_RULES) as (keyof StopRules)[]).every((k) => rules[k] === DEFAULT_STOP_RULES[k]);

  return (
    <>
      <h2 className="rules-title">Condiciones de la partida</h2>
      <p className="subtitle">Acordadlas ahora: valen para todas las rondas y no se cambian a mitad de partida.</p>

      <OptionGroup
        label="Interpretaciones"
        hint="«Gato o perro», «mango (fruta)», «se entiende que…». Cuenta solo lo escrito."
        options={STRIKE}
        value={rules.interpretations}
        onChange={(interpretations) => onRules({ interpretations })}
      />
      <OptionGroup
        label="Palabras incompletas"
        hint="Letras sueltas, abreviaturas y palabras cortadas."
        options={STRIKE}
        value={rules.incomplete}
        onChange={(incomplete) => onRules({ incomplete })}
      />
      <OptionGroup
        label="Palabras mal escritas"
        hint="Lo comprueba un diccionario en animal, fruta, color y cosa. Nombres, apellidos y ciudades los decidís vosotros."
        options={STRIKE}
        value={rules.spelling}
        onChange={(spelling) => onRules({ spelling })}
      />
      {rules.spelling === 'tachar' && (
        <>
          <OptionGroup
            label="Tildes"
            options={[{ value: 'igual', label: 'Dan igual' }, { value: 'cuentan', label: 'Cuentan como falta' }]}
            value={rules.accents}
            onChange={(accents) => onRules({ accents })}
          />
          <OptionGroup
            label="Si el diccionario se equivoca"
            options={[{ value: 'si', label: 'El anfitrión puede recuperarla' }, { value: 'no', label: 'Se queda tachada' }]}
            value={rules.host_restore}
            onChange={(host_restore) => onRules({ host_restore })}
          />
        </>
      )}
      <OptionGroup
        label="La misma palabra en dos categorías"
        hint="Por ejemplo, «Rosa» en nombre y en color."
        options={[{ value: 'vale', label: 'Vale' }, { value: 'tachar', label: 'Se tacha la segunda' }]}
        value={rules.repeat_own}
        onChange={(repeat_own) => onRules({ repeat_own })}
      />
      <OptionGroup label="Quién decide las demás palabras" options={VALIDATION} value={validationMode} onChange={onValidation} />
      {validationMode === 'vote' && (
        <OptionGroup
          label="Si la votación empata"
          options={[{ value: 'no_vale', label: 'No vale' }, { value: 'vale', label: 'Vale' }]}
          value={rules.ties}
          onChange={(ties) => onRules({ ties })}
        />
      )}

      {!isDefault && (
        <button type="button" className="ah-link" style={{ padding: '0 0 18px' }} onClick={() => onRules(DEFAULT_STOP_RULES)}>
          Volver a las condiciones recomendadas
        </button>
      )}

      <Button variant="stop" style={{ width: '100%' }} onClick={onStart} disabled={needsMorePlayers}>
        Empezar con estas condiciones
      </Button>
      {needsMorePlayers && (
        <p className="ah-hint">Con votación hacen falta al menos 2 jugadores. Invita a alguien o elige otra forma de decidir.</p>
      )}
      <Button variant="ghost" style={{ width: '100%', marginTop: 10 }} onClick={onBack}>
        Volver a los ajustes
      </Button>
    </>
  );
}

const VALIDATION_LINE: Record<ValidationMode, string> = {
  vote: 'El resto se decide por votación.',
  host: 'El resto lo decide el anfitrión.',
  auto_nonempty: 'El resto vale automáticamente.',
};

export function RulesList({ rules, validationMode }: { rules: StopRules; validationMode: ValidationMode }) {
  const tie = validationMode === 'vote' ? ` En caso de empate, ${rules.ties === 'vale' ? 'vale' : 'no vale'}.` : '';
  return (
    <ul className="rules-list">
      {describeRules(rules).map((line) => <li key={line}>{line}</li>)}
      <li>{VALIDATION_LINE[validationMode] + tie}</li>
    </ul>
  );
}
