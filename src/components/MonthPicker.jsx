import { shiftMonth } from '../utils/format.js';

export default function MonthPicker({ value, onChange, disabled = false }) {
  return (
    <div className={`month-picker${disabled ? ' disabled' : ''}`}>
      <button type="button" onClick={() => onChange(shiftMonth(value, -1))} aria-label="Previous month" disabled={disabled}>
        ‹
      </button>
      <input
        type="month"
        value={value}
        aria-label="Month"
        disabled={disabled}
        onChange={(event) => {
          if (event.target.value) onChange(event.target.value);
        }}
      />
      <button type="button" onClick={() => onChange(shiftMonth(value, 1))} aria-label="Next month" disabled={disabled}>
        ›
      </button>
    </div>
  );
}
