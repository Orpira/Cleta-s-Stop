import { isLetter, normalizeText } from '@/lib/games/ahorcado/gameLogic';

/** La palabra o frase con sus huecos. Las palabras no se parten entre líneas. */
export function SecretText({
  text,
  guessed,
  revealAll = false,
}: {
  text: string;
  guessed: string[];
  /** Enseña también lo no adivinado (en otro color). */
  revealAll?: boolean;
}) {
  const words = text.split(' ');
  const spoken = words
    .map((w) =>
      Array.from(w)
        .map((c) => (!isLetter(c) || revealAll || guessed.includes(normalizeText(c)) ? c : 'hueco'))
        .join(' ')
    )
    .join(', espacio, ');

  return (
    <div className="ah-text" role="img" aria-label={spoken}>
      {words.map((word, w) => (
        <span key={w} className="ah-word">
          {Array.from(word).map((char, i) => {
            if (!isLetter(char)) return <span key={i} className="ah-sign">{char}</span>;
            const open = guessed.includes(normalizeText(char));
            const cls = open ? 'ah-tile is-open' : revealAll ? 'ah-tile is-missed' : 'ah-tile';
            return (
              <span key={i} className={cls}>
                {open || revealAll ? char.toLocaleUpperCase('es') : ''}
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}
