import { assets } from '../data/assets.js';
export default function YearSelect({ year, onChange }) {
  const current = new Date().getFullYear();
  return (
    <label className="year-select">
      <img src={assets.imgCalendario1} alt="" width="31" height="31" />
      <select
        aria-label="Ano do relatório"
        value={year}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {Array.from({ length: 6 }, (_, index) => current - index).map((value) => (
          <option key={value} value={value}>
            Jan/{value} - Dez/{value}
          </option>
        ))}
      </select>
    </label>
  );
}
