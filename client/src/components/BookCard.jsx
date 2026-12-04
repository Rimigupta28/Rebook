import { Heart, MapPin, Sparkles } from 'lucide-react';
import { coverFallback } from '../api.js';

export default function BookCard({ book, wished, onWish, onSelect, compact = false }) {
  return (
    <article className="book-card card group min-w-0 overflow-hidden rounded-2xl border border-line shadow-card transition">
      <div className={`book-cover relative ${compact ? 'h-48' : 'h-64'} overflow-hidden`}>
        <button onClick={() => onSelect(book)} className="block h-full w-full text-left" aria-label={`View ${book.title}`}>
          <img
            src={book.cover_url || coverFallback(book.title)}
            alt={`Cover of ${book.title}`}
            onError={(event) => { event.currentTarget.src = coverFallback(book.title); }}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"
          />
          <span className="book-card__condition absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm">{book.condition_grade}</span>
        </button>
        {onWish && (
          <button
            type="button"
            onClick={() => onWish(book)}
            className={`book-card__wishlist absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full ${wished ? 'is-wished' : ''}`}
            aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            <Heart size={17} fill={wished ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
      <button onClick={() => onSelect(book)} className="card-body block w-full p-4 text-left" aria-label={`View ${book.title}`}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="book-card__category truncate text-[11px] font-bold uppercase tracking-wider">{book.category}</span>
            <span className="credit-badge book-card__price flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-sm font-bold"><Sparkles size={14} />{book.credit_price}</span>
          </div>
          <h3 className="line-clamp-1 font-display text-lg font-bold leading-tight">{book.title}</h3>
          <p className="mt-1 truncate text-sm text-muted">{book.author}</p>
          {!compact && (
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
              <span className="truncate">{book.owner_name || 'ReBook member'}</span>
              <span className="flex shrink-0 items-center gap-1"><MapPin size={12} />{book.owner_location || 'Nearby'}</span>
            </div>
          )}
      </button>
    </article>
  );
}
