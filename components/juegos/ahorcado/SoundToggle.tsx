export function SoundToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="ah-sound" aria-pressed={on} onClick={onToggle}>
      {on ? '🔔' : '🔕'} Sonidos
    </button>
  );
}
