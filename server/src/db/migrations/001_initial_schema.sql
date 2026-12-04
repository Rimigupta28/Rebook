CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  bio VARCHAR(500) NOT NULL DEFAULT '',
  location VARCHAR(120) NOT NULL DEFAULT '',
  avatar_url VARCHAR(1000) NULL,
  credit_balance INT UNSIGNED NOT NULL DEFAULT 20,
  role ENUM('member', 'admin') NOT NULL DEFAULT 'member',
  status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_status_role (status, role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS books (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  author VARCHAR(140) NOT NULL,
  isbn VARCHAR(20) NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Other',
  condition_grade ENUM('Like new', 'Very good', 'Good', 'Fair') NOT NULL DEFAULT 'Good',
  description TEXT NOT NULL,
  cover_url VARCHAR(1000) NULL,
  credit_price INT UNSIGNED NOT NULL DEFAULT 5,
  status ENUM('available', 'reserved', 'exchanged', 'removed') NOT NULL DEFAULT 'available',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_books_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  INDEX idx_books_discovery (status, category, created_at),
  INDEX idx_books_owner (owner_id, status),
  FULLTEXT INDEX idx_books_search (title, author, description)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wishlists (
  user_id BIGINT UNSIGNED NOT NULL,
  book_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, book_id),
  CONSTRAINT fk_wishlist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_wishlist_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exchange_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  requester_id BIGINT UNSIGNED NOT NULL,
  owner_id BIGINT UNSIGNED NOT NULL,
  book_id BIGINT UNSIGNED NOT NULL,
  offered_book_id BIGINT UNSIGNED NULL,
  exchange_type ENUM('credits', 'swap') NOT NULL,
  credit_amount INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('pending', 'accepted', 'declined', 'completed') NOT NULL DEFAULT 'pending',
  active_book_id BIGINT UNSIGNED GENERATED ALWAYS AS (
    CASE WHEN status IN ('pending', 'accepted') THEN book_id ELSE NULL END
  ) STORED,
  requester_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  owner_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  CONSTRAINT fk_exchange_requester FOREIGN KEY (requester_id) REFERENCES users(id),
  CONSTRAINT fk_exchange_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  CONSTRAINT fk_exchange_book FOREIGN KEY (book_id) REFERENCES books(id),
  CONSTRAINT fk_exchange_offered_book FOREIGN KEY (offered_book_id) REFERENCES books(id),
  CONSTRAINT chk_exchange_participants CHECK (requester_id <> owner_id),
  CONSTRAINT chk_exchange_shape CHECK (
    (exchange_type = 'credits' AND offered_book_id IS NULL AND credit_amount > 0) OR
    (exchange_type = 'swap' AND offered_book_id IS NOT NULL AND credit_amount = 0)
  ),
  INDEX idx_exchange_requester (requester_id, status, created_at),
  INDEX idx_exchange_owner (owner_id, status, created_at),
  INDEX idx_exchange_book_status (book_id, status),
  UNIQUE KEY uq_active_requester_book (requester_id, active_book_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wallet_ledger (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  amount INT NOT NULL,
  entry_type ENUM('welcome', 'exchange_hold', 'exchange_award', 'admin_adjustment') NOT NULL,
  reference_type VARCHAR(30) NULL,
  reference_id BIGINT UNSIGNED NULL,
  note VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ledger_user FOREIGN KEY (user_id) REFERENCES users(id),
  UNIQUE KEY uq_ledger_exchange (user_id, entry_type, reference_type, reference_id),
  INDEX idx_ledger_user_created (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reviews (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  exchange_id BIGINT UNSIGNED NOT NULL,
  reviewer_id BIGINT UNSIGNED NOT NULL,
  reviewee_id BIGINT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment VARCHAR(1000) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_review_exchange FOREIGN KEY (exchange_id) REFERENCES exchange_requests(id),
  CONSTRAINT fk_review_reviewer FOREIGN KEY (reviewer_id) REFERENCES users(id),
  CONSTRAINT fk_review_reviewee FOREIGN KEY (reviewee_id) REFERENCES users(id),
  CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5),
  UNIQUE KEY uq_review_exchange_reviewer (exchange_id, reviewer_id),
  INDEX idx_reviews_reviewee (reviewee_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  reporter_id BIGINT UNSIGNED NOT NULL,
  target_type ENUM('book', 'user') NOT NULL,
  target_id BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(1000) NOT NULL,
  status ENUM('open', 'reviewed', 'dismissed') NOT NULL DEFAULT 'open',
  admin_note VARCHAR(1000) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMP NULL,
  CONSTRAINT fk_report_reporter FOREIGN KEY (reporter_id) REFERENCES users(id),
  INDEX idx_reports_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
