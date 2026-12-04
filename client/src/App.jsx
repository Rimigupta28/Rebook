import { cloneElement, isValidElement, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp, ArrowLeftRight, BookHeart, BookOpen, Check, ChevronDown, CircleUserRound,
  Coins, Compass, Heart, LibraryBig, LogOut, Menu, Moon, Plus, Search, ShieldAlert, Sparkles,
  Star, Sun, X
} from 'lucide-react';
import { api } from './api.js';
import BookCard from './components/BookCard.jsx';

const emptyBook = {
  title: '', author: '', isbn: '', category: 'Fiction', condition: 'Good',
  description: '', coverUrl: '', creditPrice: 6
};
const pageTitles = {
  discover: ['Find your next favorite', 'Good books deserve another reader. Find something worth passing along.'],
  shelf: ['Your bookshelf', 'Keep track of the stories you are ready to share.'],
  wishlist: ['Saved for later', 'Your next great read is right here.'],
  exchanges: ['Exchange activity', 'Every book has a story. Follow yours from request to handover.'],
  wallet: ['Your credits', 'A little thank-you for keeping great books in circulation.'],
  profile: ['Your profile', 'Make it easy for your next reading friend to say hello.'],
  admin: ['Community care', 'Review reports and keep the ReBook community welcoming.']
};

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('rebook-theme') === 'dark' ? 'dark' : 'light');
  const [token, setToken] = useState(() => localStorage.getItem('rebook-token') || '');
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rebook-user') || 'null'); } catch { return null; }
  });
  const [page, setPage] = useState('discover');
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [exchanges, setExchanges] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [reports, setReports] = useState([]);
  const [filters, setFilters] = useState({ search: '', category: '', condition: '', sort: 'newest' });
  const [modal, setModal] = useState('');
  const [selectedBook, setSelectedBook] = useState(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [myShelf, setMyShelf] = useState([]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('rebook-theme', theme);
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', theme === 'dark' ? '#0b1120' : '#f4f1ea');
  }, [theme]);

  const notify = useCallback((message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3200);
  }, []);

  const loadBooks = useCallback(async () => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
    const result = await api(`/books?${params}`);
    setBooks(result.books);
    setCategories(result.categories);
  }, [filters]);

  const loadPageData = useCallback(async () => {
    if (!token) return;
    const auth = { token };
    if (page === 'wishlist') {
      const result = await api('/wishlist', auth);
      setWishlist(result.books);
    } else if (page === 'exchanges') {
      const result = await api('/exchanges', auth);
      setExchanges(result.exchanges);
    } else if (page === 'wallet') {
      const result = await api('/wallet', auth);
      setLedger(result.entries);
    } else if (page === 'shelf') {
      const result = await api(`/books?owner=${user.id}&status=available`, auth);
      setMyShelf(result.books);
    } else if (page === 'admin' && user?.role === 'admin') {
      const result = await api('/admin/reports', auth);
      setReports(result.reports);
    }
  }, [page, token, user]);

  useEffect(() => {
    if (!token) return;
    api('/auth/me', { token }).then(({ user: current }) => {
      setUser(current);
      localStorage.setItem('rebook-user', JSON.stringify(current));
    }).catch(() => signOut());
  }, [token]);

  useEffect(() => {
    if (!token) {
      setWishlist([]);
      return;
    }
    api('/wishlist', { token }).then(({ books: savedBooks }) => setWishlist(savedBooks)).catch((err) => setError(err.message));
  }, [token]);

  useEffect(() => {
    setLoading(true);
    loadBooks().catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [loadBooks]);

  useEffect(() => {
    setError('');
    loadPageData().catch((err) => setError(err.message));
  }, [loadPageData]);

  function signOut() {
    localStorage.removeItem('rebook-token');
    localStorage.removeItem('rebook-user');
    setToken('');
    setUser(null);
    setPage('discover');
    setWishlist([]);
    setExchanges([]);
  }

  function signedIn(action) {
    if (!user) {
      setModal('auth');
      return;
    }
    action?.();
  }

  async function toggleWishlist(book) {
    if (!user) return setModal('auth');
    const isSaved = wishlist.some((item) => Number(item.id) === Number(book.id));
    try {
      if (isSaved) {
        await api(`/wishlist/${book.id}`, { method: 'DELETE', token });
        setWishlist((items) => items.filter((item) => Number(item.id) !== Number(book.id)));
      } else {
        await api(`/wishlist/${book.id}`, { method: 'POST', token });
        setWishlist((items) => [...items, book]);
      }
    } catch (err) { setError(err.message); }
  }

  async function refreshUser() {
    if (!token) return;
    const { user: current } = await api('/auth/me', { token });
    setUser(current);
    localStorage.setItem('rebook-user', JSON.stringify(current));
  }

  const nav = [
    { id: 'discover', label: 'Discover', icon: Compass },
    ...(user ? [
      { id: 'shelf', label: 'My bookshelf', icon: LibraryBig },
      { id: 'wishlist', label: 'Wishlist', icon: Heart },
      { id: 'exchanges', label: 'Exchanges', icon: ArrowLeftRight },
      { id: 'wallet', label: 'Credits', icon: Coins },
      ...(user.role === 'admin' ? [{ id: 'admin', label: 'Moderation', icon: ShieldAlert }] : [])
    ] : [])
  ];

  const visibleBooks = page === 'wishlist' ? wishlist : page === 'shelf' ? myShelf : books;
  const title = pageTitles[page] || pageTitles.discover;
  const wishIds = useMemo(() => new Set(wishlist.map((item) => Number(item.id))), [wishlist]);

  async function openBook(book) {
    try {
      const [result, shelfResult] = await Promise.all([
        api(`/books/${book.id}`),
        user ? api(`/books?owner=${user.id}&status=available`, { token }) : Promise.resolve({ books: [] })
      ]);
      setMyShelf(shelfResult.books);
      setSelectedBook(result.book);
      setModal('book');
    } catch (err) { setError(err.message); }
  }

  async function createExchange(book, type, offeredBookId) {
    try {
      await api('/exchanges', { method: 'POST', token, body: { bookId: book.id, type, offeredBookId } });
      setModal('');
      notify(type === 'swap' ? 'Swap request sent.' : 'Credit request sent.');
      setPage('exchanges');
    } catch (err) { setError(err.message); }
  }

  async function exchangeAction(id, action) {
    try {
      const result = await api(`/exchanges/${id}/${action}`, { method: 'POST', token });
      notify(action === 'confirm' && result.exchange.status === 'completed'
        ? 'Handover confirmed by both readers. Exchange complete!'
        : action === 'confirm' ? 'Your handover confirmation is recorded.' : `Request ${action}d.`);
      await loadPageData();
      await refreshUser();
    } catch (err) { setError(err.message); }
  }

  async function submitReview(exchangeId, rating, comment) {
    try {
      await api('/community/reviews', { method: 'POST', token, body: { exchangeId, rating, comment } });
      notify('Thanks for leaving a review.');
      await loadPageData();
    } catch (err) { setError(err.message); }
  }

  async function submitReport(targetType, targetId, reason) {
    try {
      await api('/community/reports', { method: 'POST', token, body: { targetType, targetId, reason } });
      setModal('');
      notify('Report sent to the moderation team.');
    } catch (err) { setError(err.message); }
  }

  async function moderateReport(report, status, adminNote = '', action = 'none') {
    await api(`/admin/reports/${report.id}`, { method: 'PATCH', token, body: { status, adminNote, action } });
    notify(`Report marked ${status}.`);
    await loadPageData();
  }

  async function removeBook(bookId) {
    try {
      await api(`/books/${bookId}`, { method: 'DELETE', token });
      notify('Listing removed.');
      await loadBooks();
    } catch (err) { setError(err.message); }
  }

  return (
    <div className="app-shell min-h-screen">
      <header className="app-header sticky top-0 z-30 border-b border-line backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-5 px-4 sm:px-7">
          <button onClick={() => setPage('discover')} className="brand-lockup flex shrink-0 items-center gap-2.5 text-left">
            <span className="brand-mark grid h-10 w-10 place-items-center rounded-xl bg-accent text-on-accent"><BookOpen size={22} strokeWidth={2.2} /></span>
            <span className="brand-name font-display text-[22px] font-bold tracking-tight">rebook<span className="text-accent">.</span></span>
          </button>
          <div className="global-search hidden max-w-xl flex-1 items-center rounded-xl border border-line bg-canvas px-3.5 py-2.5 md:flex">
            <Search size={17} className="shrink-0 text-muted" />
            <input
              value={filters.search}
              onChange={(event) => setFilters({ ...filters, search: event.target.value })}
              placeholder="Search books, authors, genres..."
              className="form-control ml-2.5 w-full bg-transparent text-sm outline-none placeholder:text-muted"
            />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              className="theme-toggle"
              onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              aria-pressed={theme === 'dark'}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button onClick={() => signedIn(() => setModal('new-book'))} className="hidden items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-on-accent transition hover:bg-accent-dark sm:flex">
              <Plus size={17} /> List a book
            </button>
            {user ? (
              <div className="relative flex items-center gap-2">
                <button onClick={() => setPage('profile')} className="header-account flex items-center gap-2 rounded-xl border border-line px-2.5 py-2 text-sm font-semibold hover:bg-canvas">
                  <span className="surface-inset grid h-7 w-7 place-items-center rounded-full text-teal"><CircleUserRound size={17} /></span>
                  <span className="hidden max-w-24 truncate sm:inline">{user.name.split(' ')[0]}</span>
                  <span className="wallet-pill hidden md:inline-flex"><Coins size={13} />{user.credit_balance} Credits</span>
                  <ChevronDown size={14} className="text-muted" />
                </button>
                <button onClick={signOut} title="Sign out" className="header-signout rounded-lg p-2 text-muted hover:bg-canvas"><LogOut size={17} /></button>
              </div>
            ) : <button onClick={() => setModal('auth')} className="header-signin rounded-xl border border-line px-4 py-2.5 text-sm font-bold hover:bg-canvas">Sign in</button>}
            <button className="header-mobile-menu ml-1 rounded-lg p-2 text-ink md:hidden" onClick={() => setMobileNav(!mobileNav)} aria-label="Toggle menu"><Menu size={21} /></button>
          </div>
        </div>
        <div className="px-4 pb-3 md:hidden">
          <div className="global-search flex items-center rounded-xl border border-line bg-canvas px-3 py-2.5">
            <Search size={17} className="text-muted" />            <input value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="Search books and authors..." className="form-control ml-2 w-full bg-transparent text-sm outline-none" />
          </div>
        </div>
        {mobileNav && <div className="mobile-nav flex gap-2 overflow-auto border-t border-line px-4 py-3 md:hidden">{nav.map((item) => <NavButton key={item.id} item={item} active={page === item.id} onClick={() => { setPage(item.id); setMobileNav(false); }} />)}</div>}
      </header>

      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-8 px-4 py-7 sm:px-7 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-28 space-y-7">
            <div>
              <p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-[.12em] text-muted">Your community</p>
              <nav className="space-y-1">{nav.map((item) => <NavButton key={item.id} item={item} active={page === item.id} onClick={() => setPage(item.id)} />)}</nav>
              {user && <button onClick={() => setPage('profile')} className={`rebook-nav-link ${page === 'profile' ? 'is-active text-accent' : 'text-muted'} flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition`}><CircleUserRound size={18} />Profile</button>}
            </div>
            <div className="sidebar-callout overflow-hidden rounded-2xl p-4">
              <div className="surface-inset mb-3 grid h-9 w-9 place-items-center rounded-xl text-teal"><BookHeart size={19} /></div>
              <h3 className="font-display text-lg font-bold">Books deserve a second life.</h3>
              <p className="mt-2 text-xs leading-relaxed text-muted">Every swap keeps a good story moving and brings readers a little closer.</p>
              <button onClick={() => signedIn(() => setModal('new-book'))} className="mt-4 flex items-center gap-1 text-xs font-bold text-teal">Share a book <ArrowDownUp size={13} /></button>
            </div>
            <p className="px-3 text-[11px] leading-relaxed text-muted">ReBook credits are non-cash platform units. They can only be used to exchange books within this community.</p>
          </div>
        </aside>

        <main className="min-w-0">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="page-eyebrow mb-1.5 text-xs font-bold uppercase tracking-[.13em] text-teal">{page === 'discover' ? 'A community bookshelf' : 'Your ReBook'}</p>
              <h1 className="page-heading text-3xl font-bold tracking-tight sm:text-[38px]">{title[0]}</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted">{title[1]}</p>
            </div>
            {page === 'discover' && <button onClick={() => signedIn(() => setModal('new-book'))} className="flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-bold text-on-dark hover:bg-ink-hover sm:hidden"><Plus size={17} />List a book</button>}
          </div>
          {page === 'discover' && <HomeHero
            onShare={() => signedIn(() => setModal('new-book'))}
            onBrowse={() => document.getElementById('discover-filters')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          />}
          {error && <div role="alert" className="error-alert mb-5 flex items-center justify-between rounded-xl border px-4 py-3 text-sm"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error"><X size={16} /></button></div>}

          {page === 'discover' && <Discover
            books={books} categories={categories} filters={filters} setFilters={setFilters}
            loading={loading} wishIds={wishIds} onWish={toggleWishlist} onSelect={openBook}
            signedIn={Boolean(user)}
          />}
          {page === 'shelf' && <Shelf books={visibleBooks} onCreate={() => setModal('new-book')} onSelect={openBook} onRemove={removeBook} />}
          {page === 'wishlist' && <BookGrid books={visibleBooks} empty="Your wishlist is ready for its first book." onSelect={openBook} onWish={toggleWishlist} wishIds={wishIds} />}
          {page === 'exchanges' && <ExchangeList exchanges={exchanges} user={user} onAction={exchangeAction} onReview={submitReview} />}
          {page === 'wallet' && <Wallet user={user} entries={ledger} />}
          {page === 'profile' && <Profile token={token} user={user} setUser={(current) => { setUser(current); localStorage.setItem('rebook-user', JSON.stringify(current)); }} notify={notify} />}
          {page === 'admin' && <Admin reports={reports} onModerate={moderateReport} notify={notify} />}
        </main>
      </div>
      <footer className="site-footer mt-14 border-t border-line">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-muted sm:px-7">
          <span className="font-display text-base font-bold text-ink">rebook<span className="text-accent">.</span></span>
          <span>Good books find their next reader.</span>
          <span>Credits are non-cash and stay within the ReBook community.</span>
        </div>
      </footer>
      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-on-dark shadow-xl">{toast}</div>}
      {modal === 'auth' && <Modal title="Welcome to ReBook" onClose={() => setModal('')}><AuthForm onDone={({ token: nextToken, user: nextUser }) => {
        setToken(nextToken); setUser(nextUser); localStorage.setItem('rebook-token', nextToken); localStorage.setItem('rebook-user', JSON.stringify(nextUser)); setModal(''); notify(`Welcome, ${nextUser.name.split(' ')[0]}!`);
      }} /></Modal>}
      {modal === 'new-book' && <Modal title="List a book" onClose={() => setModal('')}><BookForm onSubmit={async (data) => {
        try { await api('/books', { method: 'POST', token, body: data }); setModal(''); notify('Your book is now on the shelf.'); await loadBooks(); if (page === 'shelf') await loadPageData(); }
        catch (err) { setError(err.message); }
      }} /></Modal>}
      {modal === 'book' && selectedBook && <Modal title="A closer look" onClose={() => setModal('')}><BookDetails
        book={selectedBook} user={user} myShelf={myShelf}
        onRequest={(type, offerId) => createExchange(selectedBook, type, offerId)}
        onReport={(reason) => submitReport('book', selectedBook.id, reason)}
      /></Modal>}
    </div>
  );
}

function NavButton({ item, active, onClick }) {
  const Icon = item.icon;
  return <button onClick={onClick} className={`rebook-nav-link ${active ? 'is-active text-accent' : 'text-muted'} flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition`}><Icon size={18} />{item.label}</button>;
}

function HomeHero({ onShare, onBrowse }) {
  return <section className="home-hero mb-7">
    <div className="home-hero__copy">
      <span className="home-hero__eyebrow"><ArrowLeftRight size={14} /> Stories in good hands</span>
      <h2>Read it. Love it.<br /><span>Pass it on.</span></h2>
      <p>Meet your next favorite book while helping someone else find theirs. Great stories are even better when they travel.</p>
      <div className="home-hero__actions">
        <button onClick={onShare} className="btn btn-berry home-hero__primary"><Plus size={17} />Share a book</button>
        <button onClick={onBrowse} className="btn btn-navy-outline home-hero__secondary">Explore the shelf <ArrowDownUp size={15} /></button>
      </div>
    </div>
    <div className="home-hero__art">
      <img src="/book-exchange.svg" alt="Illustration of books being exchanged between readers" />
    </div>
  </section>;
}

function Discover({ books, categories, filters, setFilters, loading, wishIds, onWish, onSelect, signedIn }) {
  const activeFilters = [
    ...(filters.search ? [{ key: 'search', label: `Search: ${filters.search}` }] : []),
    ...(filters.category ? [{ key: 'category', label: filters.category }] : []),
    ...(filters.condition ? [{ key: 'condition', label: filters.condition }] : [])
  ];
  return <>
    <div id="discover-filters" className="filter-toolbar mb-6 flex flex-col gap-3 rounded-2xl border border-line p-3 sm:flex-row sm:items-center">
      <div className="flex flex-1 flex-wrap gap-2">
        <select value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value })} className="form-select min-w-[145px] rounded-lg border border-line px-3 py-2.5 text-sm text-ink">
          <option value="">All genres</option>{categories.map((category) => <option key={category}>{category}</option>)}
        </select>
        <select value={filters.condition} onChange={(event) => setFilters({ ...filters, condition: event.target.value })} className="form-select min-w-[145px] rounded-lg border border-line px-3 py-2.5 text-sm text-ink">
          <option value="">Any condition</option>{['Like new', 'Very good', 'Good', 'Fair'].map((condition) => <option key={condition}>{condition}</option>)}
        </select>
      </div>
      <label className="flex items-center gap-2 px-2 text-xs font-semibold text-muted"><ArrowDownUp size={15} /><select value={filters.sort} onChange={(event) => setFilters({ ...filters, sort: event.target.value })} className="form-select py-2 text-sm text-ink outline-none"><option value="newest">Recently listed</option><option value="price-low">Credits: low to high</option><option value="price-high">Credits: high to low</option></select></label>
    </div>
    {activeFilters.length > 0 && <div className="filter-chips" aria-label="Active filters">{activeFilters.map((filter) => <button key={filter.key} className="filter-chip" onClick={() => setFilters({ ...filters, [filter.key]: '' })}>{filter.label}<X size={13} /></button>)}<button className="filter-chip" onClick={() => setFilters({ ...filters, search: '', category: '', condition: '' })}>Clear all</button></div>}
    <div className="mb-4 flex items-center justify-between"><p className="text-sm font-bold">{loading ? 'Finding books...' : `${books.length} ${books.length === 1 ? 'book' : 'books'} to discover`}</p><p className="hidden text-xs text-muted sm:block">Pass along a story. Pick up a new one.</p></div>
    <BookGrid books={books} empty="No books match those filters yet. Try a different search." onSelect={onSelect} onWish={signedIn ? onWish : undefined} wishIds={wishIds} />
  </>;
}

function BookGrid({ books, empty, onSelect, onWish, wishIds }) {
  if (!books.length) return <div className="empty-state"><div className="empty-state-icon"><BookOpen size={22} /></div><p className="font-semibold">{empty}</p><p className="mt-1 text-sm text-muted">Check back soon — the community bookshelf is always growing.</p></div>;
  return <div className="book-grid">{books.map((book) => <BookCard key={book.id} book={book} wished={wishIds?.has(Number(book.id))} onWish={onWish} onSelect={onSelect} />)}</div>;
}

function Shelf({ books, onCreate, onSelect, onRemove }) {
  return <section>
    <div className="mb-5 flex items-center justify-between"><p className="text-sm text-muted">{books.length} available listing{books.length === 1 ? '' : 's'}</p><button onClick={onCreate} className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-dark"><Plus size={16} />Add a book</button></div>
    {!books.length ? <div className="empty-state"><div className="empty-state-icon"><LibraryBig size={26} /></div><p className="font-semibold">Your shelf is waiting.</p><p className="mt-1 text-sm text-muted">List a book and give it a new chapter with another reader.</p><button onClick={onCreate} className="mt-5 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-on-accent">List your first book</button></div>
      : <div className="book-grid">{books.map((book) => <div key={book.id} className="relative"><BookCard book={book} onSelect={onSelect} /><button onClick={() => onRemove(book.id)} className="book-remove-button absolute bottom-3 right-3 rounded-lg px-2.5 py-1.5 text-[11px] font-bold shadow">Remove</button></div>)}</div>}
  </section>;
}

function ExchangeList({ exchanges, user, onAction, onReview }) {
  if (!exchanges.length) return <EmptyPanel icon={ArrowLeftRight} title="No exchanges just yet" text="Find a book you love and send a credit or swap request to its owner." />;
  return <div className="space-y-4">{exchanges.map((exchange) => {
    const requester = Number(exchange.requester_id) === Number(user.id);
    const hasConfirmed = requester ? exchange.requester_confirmed : exchange.owner_confirmed;
    const otherName = requester ? exchange.owner_name : exchange.requester_name;
    const statusClass = {
      pending: 'status-pending', accepted: 'status-accepted', completed: 'status-completed',
      declined: 'status-declined', rejected: 'status-rejected', cancelled: 'status-cancelled', canceled: 'status-canceled'
    }[exchange.status] || 'status-pending';
    return <article key={exchange.id} className="exchange-card">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <img src={exchange.book_cover || `https://placehold.co/80x112/e9edf0/596773?text=Book`} alt="" className="h-[76px] w-[54px] rounded-lg object-cover" />
          <div className="min-w-0"><span className={`exchange-status ${statusClass}`}>{exchange.status}</span>
            <h3 className="mt-2 truncate font-display text-lg font-bold">{exchange.book_title}</h3><p className="text-sm text-muted">{exchange.book_author} · {exchange.exchange_type === 'credits' ? `${exchange.credit_amount} credits` : `Swap for ${exchange.offered_title}`}</p><p className="mt-1 text-xs text-muted">{requester ? `Requested from ${otherName}` : `Requested by ${otherName}`}</p></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {exchange.status === 'pending' && !requester && <><ActionButton onClick={() => onAction(exchange.id, 'accept')} primary>Accept</ActionButton><ActionButton onClick={() => onAction(exchange.id, 'decline')}>Decline</ActionButton></>}
          {exchange.status === 'pending' && requester && <ActionButton onClick={() => onAction(exchange.id, 'cancel')}>Cancel request</ActionButton>}
          {exchange.status === 'accepted' && !hasConfirmed && <ActionButton onClick={() => onAction(exchange.id, 'confirm')} primary><Check size={14} />Confirm handover</ActionButton>}
          {exchange.status === 'accepted' && hasConfirmed && <span className="exchange-note is-confirmed rounded-lg px-3 py-2 text-xs font-semibold">You confirmed · waiting for {otherName}</span>}
          {exchange.status === 'completed' && (exchange.reviewed_by_me
            ? <span className="review-status rounded-lg px-3 py-2 text-xs font-semibold">Review shared</span>
            : <ReviewForm exchangeId={exchange.id} onSubmit={onReview} />)}
        </div>
      </div>
      {exchange.status === 'accepted' && <>
        <div className="handover-progress" aria-label="Handover confirmation progress">
          <span className={`handover-step ${exchange.requester_confirmed ? 'is-complete' : ''}`}><Check size={13} />Requester {exchange.requester_confirmed ? 'confirmed' : 'waiting'}</span>
          <span className={`handover-step ${exchange.owner_confirmed ? 'is-complete' : ''}`}><Check size={13} />Owner {exchange.owner_confirmed ? 'confirmed' : 'waiting'}</span>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">Confirm only after you have met and exchanged the book. {exchange.exchange_type === 'credits' && 'The owner receives credits after both readers confirm.'}</p>
      </>}
    </article>;
  })}</div>;
}

function Wallet({ user, entries }) {
  return <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
    <div className="wallet-balance-card rounded-2xl p-6 text-on-dark"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-on-dark-muted">Available credits</span><Coins size={20} className="wallet-coin" /></div><p className="mt-7 font-display text-5xl font-bold">{user?.credit_balance ?? 0}</p><p className="mt-2 text-sm text-on-dark-muted">ReBook credits</p><div className="mt-6 border-t border-on-dark pt-4 text-xs leading-relaxed text-on-dark-muted">Credits are non-cash. They support book exchanges within the ReBook community and cannot be withdrawn or transferred outside the platform.</div></div>
    <div className="wallet-ledger"><h2 className="mb-4 font-display text-xl font-bold">Wallet activity</h2>{!entries.length ? <p className="py-8 text-center text-sm text-muted">Your wallet activity will show up here.</p> : <div>{entries.map((entry) => <div key={entry.id} className="wallet-ledger-row"><div><p className="text-sm font-semibold">{entry.note}</p><p className="mt-1 text-xs text-muted">{new Date(entry.created_at).toLocaleDateString()} · {entry.entry_type.replaceAll('_', ' ')}</p></div><span className={`ledger-amount ${entry.amount > 0 ? 'ledger-credit' : 'ledger-debit'}`}>{entry.amount > 0 ? '+' : ''}{entry.amount} credits</span></div>)}</div>}</div>
  </div>;
}

function Profile({ token, user, setUser, notify }) {
  const [form, setForm] = useState({ name: user?.name || '', bio: user?.bio || '', location: user?.location || '', avatarUrl: user?.avatar_url || '' });
  const [reputation, setReputation] = useState(null);
  useEffect(() => { api('/users/me', { token }).then(({ reputation: result }) => setReputation(result)).catch(() => {}); }, [token]);
  return <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
    <form onSubmit={async (event) => {
      event.preventDefault();
      try { const result = await api('/users/me', { method: 'PUT', token, body: form }); setUser(result.user); notify('Profile saved.'); }
      catch (err) { notify(err.message); }
    }} className="profile-form space-y-4">
      <div><label className="mb-1.5 block text-sm font-semibold">Your name</label><input required minLength="2" maxLength="100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="form-input" /></div>
      <div><label className="mb-1.5 block text-sm font-semibold">Location</label><input maxLength="120" placeholder="City, region" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} className="form-input" /></div>
      <div><label className="mb-1.5 block text-sm font-semibold">About you</label><textarea rows="4" maxLength="500" placeholder="What do you love to read?" value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} className="form-input resize-y" /></div>
      <div><label className="mb-1.5 block text-sm font-semibold">Profile image URL <span className="font-normal text-muted">(optional)</span></label><input type="url" maxLength="1000" value={form.avatarUrl} onChange={(event) => setForm({ ...form, avatarUrl: event.target.value })} className="form-input" /></div>
      <button className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-dark">Save profile</button>
    </form>
    <aside className="profile-summary"><div className="surface-inset grid h-12 w-12 place-items-center rounded-2xl text-accent"><CircleUserRound size={24} /></div><h2 className="mt-3 font-display text-xl font-bold">{user?.name}</h2><p className="mt-1 text-sm text-muted">{user?.email}</p><div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">Credits</p><p className="mt-1 text-lg font-bold">{user?.credit_balance}</p></div><div className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">Reader rating</p><p className="mt-1 flex items-center gap-1 text-lg font-bold"><Star size={16} className="text-amber-500" fill="currentColor" />{reputation?.average_rating || '—'}</p></div></div><p className="mt-3 text-xs text-muted">{reputation?.review_count || 0} community reviews</p></aside>
  </div>;
}

function Admin({ reports, onModerate, notify }) {
  const [note, setNote] = useState({});
  const [actions, setActions] = useState({});
  const [busy, setBusy] = useState('');
  async function act(report, status) {
    setBusy(`${report.id}-${status}`);
    try {
      await onModerate(report, status, note[report.id] || '', status === 'reviewed' ? actions[report.id] || 'none' : 'none');
    } catch (err) { notify(err.message); }
    finally { setBusy(''); }
  }
  return reports.length ? <div className="space-y-3">{reports.map((report) => <article key={report.id} className="admin-report-card">
    <div className="flex flex-wrap justify-between gap-3"><div><span className="admin-report-status rounded-full px-2.5 py-1 text-xs font-bold">{report.status}</span><h2 className="mt-2 font-semibold">{report.target_type} #{report.target_id}</h2><p className="mt-1 max-w-3xl text-sm text-muted">{report.reason}</p><p className="mt-2 text-xs text-muted">Reported by {report.reporter_name} · {new Date(report.created_at).toLocaleString()}</p></div></div>
    {report.status === 'open' && <div className="mt-4 flex flex-wrap gap-2">
      <input maxLength="1000" placeholder="Optional moderation note" value={note[report.id] || ''} onChange={(event) => setNote({ ...note, [report.id]: event.target.value })} className="form-input min-w-[220px] flex-1" />
      <select value={actions[report.id] || 'none'} onChange={(event) => setActions({ ...actions, [report.id]: event.target.value })} className="form-input min-w-[185px]">
        <option value="none">No additional action</option>
        {report.target_type === 'book' && <option value="remove_book">Remove reported book</option>}
        {report.target_type === 'user' && <option value="suspend_user">Suspend reported member</option>}
      </select>
      <button disabled={Boolean(busy)} onClick={() => act(report, 'reviewed')} className="rounded-lg bg-ink px-3 py-2 text-sm font-bold text-on-dark disabled:opacity-50">{busy === `${report.id}-reviewed` ? 'Saving…' : 'Resolve report'}</button>
      <button disabled={Boolean(busy)} onClick={() => act(report, 'dismissed')} className="rounded-lg border border-line px-3 py-2 text-sm font-bold disabled:opacity-50">{busy === `${report.id}-dismissed` ? 'Saving…' : 'Dismiss'}</button>
    </div>}
  </article>)}</div> : <EmptyPanel icon={ShieldAlert} title="All clear" text="There are no reports in the moderation queue." />;
}

function AuthForm({ onDone }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { onDone(await api(`/auth/${mode === 'login' ? 'login' : 'register'}`, { method: 'POST', body: form })); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="auth-form space-y-4">
    <div className="auth-tabs flex gap-2 rounded-xl p-1">{['login', 'register'].map((option) => <button key={option} type="button" onClick={() => { setMode(option); setError(''); }} className={`flex-1 rounded-lg py-2 text-sm font-bold capitalize ${mode === option ? 'is-selected' : 'text-muted'}`}>{option === 'login' ? 'Sign in' : 'Create account'}</button>)}</div>
    {mode === 'register' && <Field label="Your name"><input required minLength="2" maxLength="100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="form-input" /></Field>}
    <Field label="Email"><input required type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="form-input" /></Field>
    <Field label="Password"><input required minLength={mode === 'register' ? 8 : undefined} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="form-input" /></Field>
    {mode === 'register' && <p className="welcome-credit-note rounded-xl p-3 text-xs leading-relaxed">Your new account starts with 20 ReBook credits. Credits are non-cash and can only be used for book exchanges.</p>}
    {mode === 'login' && <p className="demo-preview-note rounded-xl p-3 text-xs leading-relaxed">Frontend preview account: <strong>reader@rebook.local</strong> · <strong>RebookDemo!2026</strong>. Preview data stays in this browser.</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <button disabled={busy} className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-bold text-on-accent hover:bg-accent-dark disabled:opacity-60">{busy ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create your account'}</button>
    <p className="text-center text-[11px] text-muted">By continuing, you agree to keep ReBook a kind place for readers.</p>
  </form>;
}

function BookForm({ onSubmit }) {
  const [form, setForm] = useState(emptyBook);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { await onSubmit({ ...form, creditPrice: Number(form.creditPrice) }); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="book-form grid gap-3 sm:grid-cols-2">
    <Field label="Book title"><input required maxLength="180" value={form.title} onChange={(event) => set('title', event.target.value)} className="form-input" /></Field>
    <Field label="Author"><input required maxLength="140" value={form.author} onChange={(event) => set('author', event.target.value)} className="form-input" /></Field>
    <Field label="Genre"><select value={form.category} onChange={(event) => set('category', event.target.value)} className="form-input">{['Fiction', 'Science Fiction', 'Fantasy', 'Mystery', 'Romance', 'Memoir', 'Nonfiction', 'History', 'Personal Growth', 'Children', 'Other'].map((item) => <option key={item}>{item}</option>)}</select></Field>
    <Field label="Condition"><select value={form.condition} onChange={(event) => set('condition', event.target.value)} className="form-input">{['Like new', 'Very good', 'Good', 'Fair'].map((item) => <option key={item}>{item}</option>)}</select></Field>
    <Field label="Credit value"><input required type="number" min="1" max="100" value={form.creditPrice} onChange={(event) => set('creditPrice', event.target.value)} className="form-input" /></Field>
    <Field label="ISBN (optional)"><input maxLength="20" value={form.isbn} onChange={(event) => set('isbn', event.target.value)} className="form-input" /></Field>
    <div className="sm:col-span-2"><Field label="Description"><textarea required minLength="10" rows="3" maxLength="10000" value={form.description} onChange={(event) => set('description', event.target.value)} className="form-input resize-y" /></Field></div>
    <div className="sm:col-span-2"><Field label="Cover image URL (optional)"><input type="url" maxLength="1000" placeholder="https://…" value={form.coverUrl} onChange={(event) => set('coverUrl', event.target.value)} className="form-input" /></Field></div>
    {error && <p className="sm:col-span-2 text-sm text-red-700">{error}</p>}
    <button disabled={busy} className="sm:col-span-2 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-on-accent hover:bg-accent-dark disabled:opacity-60">{busy ? 'Saving…' : 'Publish listing'}</button>
  </form>;
}

function BookDetails({ book, user, myShelf, onRequest, onReport }) {
  const [type, setType] = useState('credits');
  const [offeredBookId, setOfferedBookId] = useState('');
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');
  const ownBook = user && Number(user.id) === Number(book.owner_id);
  return <div>
    <div className="flex gap-5">
      <img src={book.cover_url || `https://placehold.co/240x340/e9edf0/596773?text=Book`} alt={`Cover of ${book.title}`} className="h-52 w-36 shrink-0 rounded-xl object-cover sm:h-64 sm:w-44" />
      <div className="min-w-0"><span className="text-xs font-bold uppercase tracking-wider text-teal">{book.category}</span><h2 className="mt-1 font-display text-2xl font-bold">{book.title}</h2><p className="mt-1 text-sm text-muted">{book.author}</p><p className="mt-3 text-xs font-semibold">{book.condition_grade}</p><p className="mt-4 text-sm leading-relaxed text-muted">{book.description}</p><p className="mt-4 text-xs text-muted">Listed by <span className="font-semibold text-ink">{book.owner_name}</span>{book.owner_location ? ` · ${book.owner_location}` : ''}</p></div>
    </div>
    <div className="mt-5 border-t border-line pt-4">
      {!user ? <p className="text-sm text-muted">Sign in to request this book.</p> : ownBook ? <p className="text-sm text-muted">This is your listing. Thanks for sharing it!</p> : book.status !== 'available' ? <p className="text-sm text-muted">This book is not currently available.</p> : <>
        <div className="mb-3 flex items-center justify-between"><p className="text-sm font-bold">Make it yours</p><span className="credit-badge flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-bold"><Sparkles size={14} />{book.credit_price} credits</span></div>
        <div className="mb-3 flex gap-2"><button onClick={() => setType('credits')} className={`exchange-mode-button exchange-mode-button--credits flex-1 rounded-lg border px-3 py-2 text-sm font-semibold ${type === 'credits' ? 'is-active' : ''}`}><Coins size={15} className="mr-1 inline" />Use credits</button><button onClick={() => setType('swap')} className={`exchange-mode-button exchange-mode-button--swap flex-1 rounded-lg border px-3 py-2 text-sm font-semibold ${type === 'swap' ? 'is-active' : ''}`}><ArrowLeftRight size={15} className="mr-1 inline" />Direct swap</button></div>
        {type === 'swap' && <select value={offeredBookId} onChange={(event) => setOfferedBookId(event.target.value)} className="form-input mb-3"><option value="">Choose one of your available books</option>{myShelf.map((item) => <option value={item.id} key={item.id}>{item.title} — {item.author}</option>)}</select>}
        <button onClick={() => onRequest(type, offeredBookId || undefined)} disabled={type === 'swap' && !offeredBookId} className="btn-berry w-full rounded-xl px-4 py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50">Send {type === 'swap' ? 'swap' : 'credit'} request</button>
      </>}
      {user && !ownBook && <div className="mt-3">{reporting ? <form onSubmit={(event) => { event.preventDefault(); onReport(reason); }} className="flex gap-2"><input required minLength="10" maxLength="1000" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Tell us what concerns you" className="form-input" /><button className="rounded-lg bg-ink px-3 text-sm font-bold text-on-dark">Send</button></form> : <button onClick={() => setReporting(true)} className="text-xs font-semibold text-muted hover:text-ink">Report this listing</button>}</div>}
    </div>
  </div>;
}

function ReviewForm({ exchangeId, onSubmit }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(false);
  if (sent) return <span className="review-status rounded-lg px-3 py-2 text-xs font-semibold">Review shared</span>;
  return open ? <form onSubmit={async (event) => { event.preventDefault(); await onSubmit(exchangeId, rating, comment); setSent(true); }} className="review-form flex flex-wrap items-center gap-2">
    <select value={rating} onChange={(event) => setRating(Number(event.target.value))} aria-label="Rating" className="rounded-lg border border-line px-2 py-2 text-sm">{[5, 4, 3, 2, 1].map((number) => <option key={number} value={number}>{number} star{number > 1 ? 's' : ''}</option>)}</select>
    <input maxLength="1000" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Add a note (optional)" className="form-input max-w-48" />
    <button className="rounded-lg bg-ink px-3 py-2 text-xs font-bold text-on-dark">Send review</button>
  </form> : <button onClick={() => setOpen(true)} className="rounded-lg border border-line px-3 py-2 text-xs font-bold"><Star size={13} className="mr-1 inline" />Leave review</button>;
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    function onKey(event) { if (event.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);
  return <div className="modal-backdrop fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div role="dialog" aria-modal="true" aria-label={title} className="modal-content max-h-[92vh] w-full max-w-[580px] p-5 shadow-2xl sm:p-7">
      <div className="mb-5 flex items-center justify-between"><h2 className="font-display text-2xl font-bold">{title}</h2><button onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-canvas" aria-label="Close dialog"><X size={19} /></button></div>
      {children}
    </div>
  </div>;
}

function Field({ label, children }) {
  const control = isValidElement(children)
    ? cloneElement(children, { className: `${children.type === 'select' ? 'form-select' : 'form-control'} ${children.props.className || ''}`.trim() })
    : children;
  return <label className="block text-sm font-semibold">{label}<span className="mt-1.5 block">{control}</span></label>;
}

function ActionButton({ children, onClick, primary = false }) {
  return <button onClick={onClick} className={`action-button flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${primary ? 'action-button--primary' : ''}`}>{children}</button>;
}

function EmptyPanel({ icon: Icon, title, text }) {
  return <div className="empty-state"><div className="empty-state-icon"><Icon size={22} /></div><p className="font-semibold">{title}</p><p className="mx-auto mt-1 max-w-sm px-4 text-sm text-muted">{text}</p></div>;
}

export default App;
