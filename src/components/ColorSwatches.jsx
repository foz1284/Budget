import { PALETTE } from '../store/storage.js';

export default function ColorSwatches({ value, onChange }) {
  return (
    <div className="swatches" role="radiogroup" aria-label="Color">
      {PALETTE.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={value === color}
          aria-label={color}
          className={`swatch${value === color ? ' selected' : ''}`}
          style={{ background: color }}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  );
}
