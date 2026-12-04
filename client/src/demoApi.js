const STORAGE_KEY = 'rebook-frontend-demo';

const demoUsers = () => [
  {
    id: 1, name: 'Alex Reader', email: 'reader@rebook.local', password: 'RebookDemo!2026',
    bio: 'Always looking for a thoughtful story to pass along.', location: 'Portland, OR',
    avatar_url: '', credit_balance: 20, role: 'member', status: 'active'
  },
  {
    id: 2, name: 'Maya Chen', email: 'maya@rebook.local', password: 'RebookDemo!2026',
    bio: 'Mystery, science fiction, and a little bit of everything.', location: 'Seattle, WA',
    avatar_url: '', credit_balance: 20, role: 'member', status: 'active'
  },
  {
    id: 3, name: 'ReBook Admin', email: 'admin@rebook.local', password: 'RebookDemo!2026',
    bio: 'Helping readers find their next favorite.', location: 'ReBook',
    avatar_url: '', credit_balance: 20, role: 'admin', status: 'active'
  }
];

const daysAgo = (days) => new Date(Date.now() - days * 86_400_000).toISOString();

function initialState() {
  const users = demoUsers();
  const books = [
    {
      id: 1, owner_id: 2, title: 'The Midnight Library', author: 'Matt Haig', category: 'Fiction',
      condition_grade: 'Very good', description: 'A thoughtful novel about second chances and the lives we might have lived.',
      credit_price: 8, cover_url: 'https://covers.openlibrary.org/b/isbn/9780525559474-L.jpg',
      status: 'available', created_at: daysAgo(1)
    },
    {
      id: 2, owner_id: 2, title: 'Educated', author: 'Tara Westover', category: 'Memoir',
      condition_grade: 'Good', description: 'A powerful memoir about family, education, and finding your own path.',
      credit_price: 6, cover_url: 'https://covers.openlibrary.org/b/isbn/9780399590504-L.jpg',
      status: 'available', created_at: daysAgo(2)
    },
    {
      id: 3, owner_id: 1, title: 'Project Hail Mary', author: 'Andy Weir', category: 'Science Fiction',
      condition_grade: 'Like new', description: 'A lone astronaut wakes up far from home with a mission to save humanity.',
      credit_price: 10, cover_url: 'https://covers.openlibrary.org/b/isbn/9780593135204-L.jpg',
      status: 'available', created_at: daysAgo(3)
    },
    {
      id: 4, owner_id: 1, title: 'Atomic Habits', author: 'James Clear', category: 'Personal Growth',
      condition_grade: 'Very good', description: 'A practical guide to building good habits and breaking bad ones.',
      credit_price: 7, cover_url: 'https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg',
      status: 'available', created_at: daysAgo(4)
    },
    {
      id: 5, owner_id: 2, title: 'The Song of Achilles', author: 'Madeline Miller', category: 'Fiction',
      condition_grade: 'Good', description: 'A lyrical retelling of the friendship and love between Achilles and Patroclus.',
      credit_price: 6, cover_url: 'https://covers.openlibrary.org/b/isbn/9780062060624-L.jpg',
      status: 'available', created_at: daysAgo(5)
    },
    {
      id: 6, owner_id: 3, title: 'The Alchemist', author: 'Paulo Coelho', category: 'Fiction',
      condition_grade: 'Good', description: 'A young shepherd sets out on a journey to discover the meaning of his dreams.',
      credit_price: 5, cover_url: 'https://covers.openlibrary.org/b/isbn/9780062315007-L.jpg',
      status: 'available', created_at: daysAgo(6)
    },
    {
      id: 7, owner_id: 3, title: 'Braiding Sweetgrass', author: 'Robin Wall Kimmerer', category: 'Nature',
      condition_grade: 'Very good', description: 'Indigenous wisdom, scientific knowledge, and the lessons plants can teach us.',
      credit_price: 9, cover_url: 'https://covers.openlibrary.org/b/isbn/9781571313560-L.jpg',
      status: 'available', created_at: daysAgo(7)
    },
    {
      id: 8, owner_id: 2, title: 'The Creative Act', author: 'Rick Rubin', category: 'Art & Design',
      condition_grade: 'Like new', description: 'A welcoming guide to creativity, curiosity, and making meaningful work.',
      credit_price: 8, cover_url: 'https://covers.openlibrary.org/b/isbn/9780593652886-L.jpg',
      status: 'available', created_at: daysAgo(8)
    }
  ];
  return {
    users,
    books,
    wishlists: [],
    exchanges: [],
    ledger: users.map((user, index) => ({
      id: index + 1, user_id: user.id, amount: 20, entry_type: 'welcome',
      note: 'Welcome credits', created_at: daysAgo(30), reference_type: 'user', reference_id: user.id
    })),
    reviews: [],
    reports: [],
    nextUserId: 4,
    nextBookId: 9,
    nextExchangeId: 1,
    nextLedgerId: 4,
    nextReviewId: 1,
    nextReportId: 1
  };
}

function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && Array.isArray(saved.users) && Array.isArray(saved.books)) return saved;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
  const state = initialState();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  return state;
}

function save(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function publicUser(user) {
  if (!user) return null;
  const { password, status, ...result } = user;
  return result;
}

function currentUser(state, token) {
  const id = Number(String(token || '').replace(/^rebook-demo-/, ''));
  const user = state.users.find((item) => item.id === id && item.status === 'active');
  if (!user) throw new Error('Please sign in to continue.');
  return user;
}

function withBookOwner(book, state) {
  const owner = state.users.find((item) => item.id === book.owner_id);
  return {
    ...book,
    owner_name: owner?.name || 'ReBook member',
    owner_location: owner?.location || '',
    owner_avatar: owner?.avatar_url || ''
  };
}

function fail(message) {
  throw new Error(message);
}

function matchingReviews(state, userId) {
  return state.reviews
    .filter((review) => review.reviewee_id === Number(userId))
    .map((review) => ({
      ...review,
      reviewer_name: state.users.find((user) => user.id === review.reviewer_id)?.name || 'ReBook reader'
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function demoApi(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body || {};
  const url = new URL(path, 'http://rebook.local');
  const route = url.pathname;
  const state = readState();

  if (route === '/auth/register' && method === 'POST') {
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (name.length < 2 || !email.includes('@') || password.length < 8) fail('Enter a name, valid email, and password with at least 8 characters.');
    if (state.users.some((user) => user.email === email)) fail('An account with this email already exists.');
    const user = {
      id: state.nextUserId++, name, email, password, bio: '', location: '', avatar_url: '',
      credit_balance: 20, role: 'member', status: 'active'
    };
    state.users.push(user);
    state.ledger.push({
      id: state.nextLedgerId++, user_id: user.id, amount: 20, entry_type: 'welcome',
      reference_type: 'user', reference_id: user.id, note: 'Welcome credits', created_at: new Date().toISOString()
    });
    save(state);
    return { token: `rebook-demo-${user.id}`, user: publicUser(user) };
  }

  if (route === '/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const user = state.users.find((item) => item.email === email && item.password === body.password && item.status === 'active');
    if (!user) fail('Email or password is incorrect.');
    return { token: `rebook-demo-${user.id}`, user: publicUser(user) };
  }

  if (route === '/auth/me') return { user: publicUser(currentUser(state, options.token)) };

  if (route === '/books' && method === 'GET') {
    const search = (url.searchParams.get('search') || '').toLowerCase();
    const category = url.searchParams.get('category');
    const condition = url.searchParams.get('condition');
    const owner = url.searchParams.get('owner');
    const status = url.searchParams.get('status') || 'available';
    const sort = url.searchParams.get('sort') || 'newest';
    let books = state.books.filter((book) =>
      (status === 'all' ? book.status === 'available' : book.status === status) &&
      (!owner || book.owner_id === Number(owner)) &&
      (!category || book.category === category) &&
      (!condition || book.condition_grade === condition) &&
      (!search || `${book.title} ${book.author} ${book.description}`.toLowerCase().includes(search))
    );
    if (sort === 'price-low') books.sort((a, b) => a.credit_price - b.credit_price);
    else if (sort === 'price-high') books.sort((a, b) => b.credit_price - a.credit_price);
    else books.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return {
      books: books.slice(0, 100).map((book) => withBookOwner(book, state)),
      categories: [...new Set(state.books.filter((book) => book.status === 'available').map((book) => book.category))].sort()
    };
  }

  const bookMatch = route.match(/^\/books\/(\d+)$/);
  if (bookMatch && method === 'GET') {
    const book = state.books.find((item) => item.id === Number(bookMatch[1]) && item.status !== 'removed');
    if (!book) fail('Book listing not found.');
    return { book: withBookOwner(book, state) };
  }

  if (route === '/books' && method === 'POST') {
    const user = currentUser(state, options.token);
    const book = {
      id: state.nextBookId++, owner_id: user.id, title: body.title, author: body.author,
      isbn: body.isbn || null, category: body.category || 'Other', condition_grade: body.condition || 'Good',
      description: body.description, cover_url: body.coverUrl || null, credit_price: Number(body.creditPrice || 5),
      status: 'available', created_at: new Date().toISOString()
    };
    state.books.push(book);
    save(state);
    return { book: withBookOwner(book, state) };
  }

  if (bookMatch && method === 'DELETE') {
    const user = currentUser(state, options.token);
    const book = state.books.find((item) => item.id === Number(bookMatch[1]) && item.owner_id === user.id && item.status === 'available');
    if (!book) fail('Available listing not found or you do not own it.');
    book.status = 'removed';
    save(state);
    return { message: 'Listing removed.' };
  }

  if (route === '/wishlist' && method === 'GET') {
    const user = currentUser(state, options.token);
    const ids = state.wishlists.filter((item) => item.user_id === user.id).map((item) => item.book_id);
    return { books: state.books.filter((book) => ids.includes(book.id) && book.status !== 'removed').map((book) => withBookOwner(book, state)) };
  }

  const wishlistMatch = route.match(/^\/wishlist\/(\d+)$/);
  if (wishlistMatch && method === 'POST') {
    const user = currentUser(state, options.token);
    const bookId = Number(wishlistMatch[1]);
    const book = state.books.find((item) => item.id === bookId && item.status === 'available');
    if (!book) fail('Available book not found.');
    if (!state.wishlists.some((item) => item.user_id === user.id && item.book_id === bookId)) {
      state.wishlists.push({ user_id: user.id, book_id: bookId });
      save(state);
    }
    return { message: 'Added to your wishlist.' };
  }
  if (wishlistMatch && method === 'DELETE') {
    const user = currentUser(state, options.token);
    state.wishlists = state.wishlists.filter((item) => !(item.user_id === user.id && item.book_id === Number(wishlistMatch[1])));
    save(state);
    return { message: 'Removed from your wishlist.' };
  }

  if (route === '/exchanges' && method === 'GET') {
    const user = currentUser(state, options.token);
    const exchanges = state.exchanges
      .filter((item) => item.requester_id === user.id || item.owner_id === user.id)
      .map((item) => {
        const book = state.books.find((entry) => entry.id === item.book_id) || {};
        const offered = state.books.find((entry) => entry.id === item.offered_book_id) || {};
        return {
          ...item,
          book_title: book.title || 'Book listing',
          book_author: book.author || '',
          book_cover: book.cover_url || '',
          offered_title: offered.title || null,
          offered_author: offered.author || null,
          requester_name: state.users.find((entry) => entry.id === item.requester_id)?.name || 'Reader',
          owner_name: state.users.find((entry) => entry.id === item.owner_id)?.name || 'Reader',
          reviewed_by_me: state.reviews.some((review) => review.exchange_id === item.id && review.reviewer_id === user.id)
        };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { exchanges };
  }

  if (route === '/exchanges' && method === 'POST') {
    const requester = currentUser(state, options.token);
    const book = state.books.find((item) => item.id === Number(body.bookId));
    if (!book || book.status !== 'available') fail('This book is no longer available.');
    if (book.owner_id === requester.id) fail('You cannot request your own book.');
    if (!['credits', 'swap'].includes(body.type)) fail('Choose a credit exchange or a direct swap.');
    if (state.exchanges.some((item) => item.requester_id === requester.id && item.book_id === book.id && ['pending', 'accepted'].includes(item.status))) {
      fail('You already have an active request for this book.');
    }
    let offeredBook = null;
    if (body.type === 'swap') {
      offeredBook = state.books.find((item) => item.id === Number(body.offeredBookId) && item.owner_id === requester.id && item.status === 'available');
      if (!offeredBook) fail('Choose one of your available books to offer.');
    }
    const exchange = {
      id: state.nextExchangeId++, requester_id: requester.id, owner_id: book.owner_id,
      book_id: book.id, offered_book_id: offeredBook?.id || null, exchange_type: body.type,
      credit_amount: body.type === 'credits' ? book.credit_price : 0, status: 'pending',
      requester_confirmed: false, owner_confirmed: false, created_at: new Date().toISOString()
    };
    state.exchanges.push(exchange);
    save(state);
    return { exchange };
  }

  const exchangeMatch = route.match(/^\/exchanges\/(\d+)\/(accept|decline|cancel|confirm)$/);
  if (exchangeMatch && method === 'POST') {
    const user = currentUser(state, options.token);
    const exchange = state.exchanges.find((item) => item.id === Number(exchangeMatch[1]));
    const action = exchangeMatch[2];
    if (!exchange) fail('Exchange not found.');
    if (action === 'accept') {
      if (exchange.owner_id !== user.id || exchange.status !== 'pending') fail('This request is unavailable or no longer pending.');
      const book = state.books.find((item) => item.id === exchange.book_id);
      if (!book || book.status !== 'available') fail('This book has already been reserved.');
      if (exchange.exchange_type === 'credits') {
        const requester = state.users.find((item) => item.id === exchange.requester_id);
        if (!requester || requester.credit_balance < exchange.credit_amount) fail('The requester no longer has enough credits.');
        requester.credit_balance -= exchange.credit_amount;
        state.ledger.push({
          id: state.nextLedgerId++, user_id: requester.id, amount: -exchange.credit_amount,
          entry_type: 'exchange_hold', reference_type: 'exchange', reference_id: exchange.id,
          note: 'Credits reserved for an accepted exchange', created_at: new Date().toISOString()
        });
      }
      if (exchange.offered_book_id) {
        const offered = state.books.find((item) => item.id === exchange.offered_book_id && item.owner_id === exchange.requester_id && item.status === 'available');
        if (!offered) fail('The offered book is no longer available.');
        offered.status = 'reserved';
      }
      book.status = 'reserved';
      for (const other of state.exchanges) {
        if (other.id !== exchange.id && other.status === 'pending' &&
          (other.book_id === exchange.book_id || other.book_id === exchange.offered_book_id)) other.status = 'declined';
      }
      exchange.status = 'accepted';
      exchange.accepted_at = new Date().toISOString();
    } else if (action === 'decline') {
      if (exchange.owner_id !== user.id || exchange.status !== 'pending') fail('This request is unavailable or no longer pending.');
      exchange.status = 'declined';
    } else if (action === 'cancel') {
      if (exchange.requester_id !== user.id || exchange.status !== 'pending') fail('Only your pending requests can be cancelled.');
      exchange.status = 'declined';
    } else {
      if (![exchange.owner_id, exchange.requester_id].includes(user.id) || exchange.status !== 'accepted') fail('Only accepted exchanges can be confirmed.');
      const requesterSide = exchange.requester_id === user.id;
      if ((requesterSide && exchange.requester_confirmed) || (!requesterSide && exchange.owner_confirmed)) fail('You have already confirmed this handover.');
      if (requesterSide) exchange.requester_confirmed = true;
      else exchange.owner_confirmed = true;
      if (exchange.requester_confirmed && exchange.owner_confirmed) {
        if (exchange.exchange_type === 'credits') {
          const owner = state.users.find((item) => item.id === exchange.owner_id);
          owner.credit_balance += exchange.credit_amount;
          state.ledger.push({
            id: state.nextLedgerId++, user_id: owner.id, amount: exchange.credit_amount,
            entry_type: 'exchange_award', reference_type: 'exchange', reference_id: exchange.id,
            note: 'Credits awarded after both parties confirmed handover', created_at: new Date().toISOString()
          });
        }
        state.books.find((item) => item.id === exchange.book_id).status = 'exchanged';
        if (exchange.offered_book_id) state.books.find((item) => item.id === exchange.offered_book_id).status = 'exchanged';
        exchange.status = 'completed';
        exchange.completed_at = new Date().toISOString();
      }
    }
    save(state);
    return { exchange };
  }

  if (route === '/wallet' && method === 'GET') {
    const user = currentUser(state, options.token);
    return {
      balance: user.credit_balance,
      entries: state.ledger.filter((entry) => entry.user_id === user.id).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100)
    };
  }

  if (route === '/users/me' && method === 'GET') {
    const user = currentUser(state, options.token);
    const reviews = matchingReviews(state, user.id);
    return {
      user: publicUser(user),
      ledger: state.ledger.filter((entry) => entry.user_id === user.id).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50),
      reputation: {
        average_rating: reviews.length ? Number((reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length).toFixed(1)) : null,
        review_count: reviews.length
      }
    };
  }
  if (route === '/users/me' && method === 'PUT') {
    const user = currentUser(state, options.token);
    user.name = String(body.name || user.name).trim();
    user.bio = String(body.bio || '').slice(0, 500);
    user.location = String(body.location || '').slice(0, 120);
    user.avatar_url = body.avatarUrl || '';
    save(state);
    return { user: publicUser(user) };
  }

  const profileMatch = route.match(/^\/users\/(\d+)$/);
  if (profileMatch && method === 'GET') {
    const user = state.users.find((item) => item.id === Number(profileMatch[1]) && item.status === 'active');
    if (!user) fail('Member profile not found.');
    const reviews = matchingReviews(state, user.id);
    return {
      user: publicUser(user),
      reviews: reviews.slice(0, 20),
      books: state.books.filter((book) => book.owner_id === user.id && ['available', 'reserved'].includes(book.status)).map((book) => withBookOwner(book, state))
    };
  }

  if (route.startsWith('/community/reviews/user/') && method === 'GET') {
    return { reviews: matchingReviews(state, route.split('/').pop()).slice(0, 30) };
  }
  if (route === '/community/reviews' && method === 'POST') {
    const user = currentUser(state, options.token);
    const exchange = state.exchanges.find((item) => item.id === Number(body.exchangeId) && item.status === 'completed');
    if (!exchange || ![exchange.requester_id, exchange.owner_id].includes(user.id)) fail('A review can only be left for a completed exchange you participated in.');
    if (state.reviews.some((item) => item.exchange_id === exchange.id && item.reviewer_id === user.id)) fail('You already reviewed this exchange.');
    const review = {
      id: state.nextReviewId++, exchange_id: exchange.id, reviewer_id: user.id,
      reviewee_id: exchange.requester_id === user.id ? exchange.owner_id : exchange.requester_id,
      rating: Number(body.rating), comment: String(body.comment || '').slice(0, 1000), created_at: new Date().toISOString()
    };
    state.reviews.push(review);
    save(state);
    return { id: review.id, message: 'Thank you for sharing your experience.' };
  }

  if (route === '/community/reports' && method === 'POST') {
    const user = currentUser(state, options.token);
    const report = {
      id: state.nextReportId++, reporter_id: user.id, target_type: body.targetType,
      target_id: Number(body.targetId), reason: body.reason, status: 'open',
      created_at: new Date().toISOString(), admin_note: ''
    };
    state.reports.push(report);
    save(state);
    return { message: 'Report sent to the ReBook moderation team.' };
  }

  if (route === '/admin/reports' && method === 'GET') {
    currentUser(state, options.token);
    if (currentUser(state, options.token).role !== 'admin') fail('Administrator access required.');
    return { reports: state.reports.map((report) => ({
      ...report, reporter_name: state.users.find((user) => user.id === report.reporter_id)?.name || 'Reader'
    })) };
  }

  const moderationMatch = route.match(/^\/admin\/reports\/(\d+)$/);
  if (moderationMatch && method === 'PATCH') {
    const admin = currentUser(state, options.token);
    if (admin.role !== 'admin') fail('Administrator access required.');
    const report = state.reports.find((item) => item.id === Number(moderationMatch[1]));
    if (!report) fail('Report not found.');
    if (body.action === 'remove_book' && report.target_type === 'book') {
      const book = state.books.find((item) => item.id === report.target_id);
      if (book) book.status = 'removed';
    }
    if (body.action === 'suspend_user' && report.target_type === 'user') {
      const target = state.users.find((item) => item.id === report.target_id);
      if (target && target.id !== admin.id) target.status = 'suspended';
    }
    report.status = body.status || 'reviewed';
    report.admin_note = body.adminNote || '';
    report.reviewed_at = new Date().toISOString();
    save(state);
    return { message: 'Report updated.' };
  }

  const removeMatch = route.match(/^\/admin\/books\/(\d+)\/remove$/);
  if (removeMatch && method === 'POST') {
    const admin = currentUser(state, options.token);
    if (admin.role !== 'admin') fail('Administrator access required.');
    const book = state.books.find((item) => item.id === Number(removeMatch[1]));
    if (book) book.status = 'removed';
    save(state);
    return { message: 'Listing removed from the marketplace.' };
  }

  const userStatusMatch = route.match(/^\/admin\/users\/(\d+)\/status$/);
  if (userStatusMatch && method === 'PATCH') {
    const admin = currentUser(state, options.token);
    if (admin.role !== 'admin') fail('Administrator access required.');
    const target = state.users.find((item) => item.id === Number(userStatusMatch[1]));
    if (!target || target.id === admin.id) fail('Member not found or unavailable.');
    target.status = body.status;
    save(state);
    return { message: `Member ${body.status}.` };
  }

  fail(`This frontend demo does not support ${method} ${route}.`);
}
