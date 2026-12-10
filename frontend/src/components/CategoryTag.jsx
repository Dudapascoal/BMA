import { normalize } from '../services/format.js';
import './category-tag.css';

export default function CategoryTag({ category }) {
  if (!category) return '—';
  const key = normalize(category).trim().replace(/[\s_]+/g, '-');
  return <span className="stock-category-tag" data-category={key}>{category}</span>;
}
