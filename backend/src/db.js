const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.resolve(__dirname, '../database.sqlite');
const dbDir = path.dirname(dbPath);

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Error opening SQLite database:', err.message);
  } else {
    console.log('✅ Connected to SQLite database at:', dbPath);
  }
});

// Promisified database helpers
const dbRun = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
};

const dbGet = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const dbAll = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

// Initialize schema tables
async function initSchema() {
  db.serialize(() => {
    // Users table
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT,
        name TEXT,
        role TEXT DEFAULT 'USER',
        college TEXT,
        year TEXT,
        branch TEXT,
        phone TEXT,
        avatar_url TEXT,
        bio TEXT,
        skills TEXT,
        interests TEXT,
        is_active INTEGER DEFAULT 1,
        banned INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Safely ensure extra profile fields exist on users table
    const userColumns = [
      'setup_completed INTEGER DEFAULT 0',
      'roll_no TEXT',
      'job_title TEXT',
      'company TEXT',
      'state TEXT',
      'address TEXT',
      'pincode TEXT',
      'linkedin TEXT',
      'instagram TEXT',
      'terms_version INTEGER DEFAULT 0',
      'agreed_to_terms_at TEXT'
    ];
    userColumns.forEach(col => {
      db.run(`ALTER TABLE users ADD COLUMN ${col}`, () => {});
    });

    // Events table
    db.run(`
      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT,
        type TEXT DEFAULT 'event',
        venue TEXT,
        date TEXT,
        start_timestamp INTEGER,
        end_timestamp INTEGER,
        ticket_price REAL DEFAULT 0,
        registration_closed INTEGER DEFAULT 0,
        registrations_count INTEGER DEFAULT 0,
        waitlist_count INTEGER DEFAULT 0,
        host_uid TEXT,
        host_name TEXT,
        banner_url TEXT,
        status TEXT DEFAULT 'published',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Fests table
    db.run(`
      CREATE TABLE IF NOT EXISTS fests (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        venue TEXT,
        start_date TEXT,
        end_date TEXT,
        host_uid TEXT,
        banner_url TEXT,
        status TEXT DEFAULT 'published',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Registrations table
    db.run(`
      CREATE TABLE IF NOT EXISTS registrations (
        id TEXT PRIMARY KEY,
        event_id TEXT,
        fest_id TEXT,
        uid TEXT NOT NULL,
        email TEXT NOT NULL,
        user_name TEXT,
        status TEXT DEFAULT 'approved',
        paid INTEGER DEFAULT 0,
        payment_id TEXT,
        ticket_code TEXT,
        attended INTEGER DEFAULT 0,
        attended_at DATETIME,
        exited INTEGER DEFAULT 0,
        food_scanned INTEGER DEFAULT 0,
        vehicle_scanned INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Connections table
    db.run(`
      CREATE TABLE IF NOT EXISTS connections (
        id TEXT PRIMARY KEY,
        sender_id TEXT NOT NULL,
        receiver_id TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Announcements / Notifications table
    db.run(`
      CREATE TABLE IF NOT EXISTS announcements (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT,
        type TEXT DEFAULT 'broadcast',
        target_uid TEXT,
        event_id TEXT,
        sender_name TEXT,
        read INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Institutes table
    db.run(`
      CREATE TABLE IF NOT EXISTS institutes (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        code TEXT,
        city TEXT,
        state TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Refunds table
    db.run(`
      CREATE TABLE IF NOT EXISTS refunds (
        id TEXT PRIMARY KEY,
        registration_id TEXT,
        event_id TEXT,
        user_email TEXT,
        amount REAL,
        reason TEXT,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Platform Feedback table
    db.run(`
      CREATE TABLE IF NOT EXISTS platform_feedback (
        id TEXT PRIMARY KEY,
        uid TEXT,
        user_name TEXT,
        email TEXT,
        message TEXT NOT NULL,
        rating INTEGER DEFAULT 5,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Event Feedback table
    db.run(`
      CREATE TABLE IF NOT EXISTS event_feedback (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        uid TEXT,
        rating INTEGER DEFAULT 5,
        comments TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Hub Links table (URL Shortener & QR codes)
    db.run(`
      CREATE TABLE IF NOT EXISTS hub_links (
        code TEXT PRIMARY KEY,
        title TEXT,
        original_url TEXT NOT NULL,
        qr_url TEXT,
        clicks INTEGER DEFAULT 0,
        last_click_at DATETIME,
        created_by TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Event Assets table
    db.run(`
      CREATE TABLE IF NOT EXISTS event_assets (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        name TEXT,
        file_url TEXT NOT NULL,
        uploaded_by TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Event Volunteers table
    db.run(`
      CREATE TABLE IF NOT EXISTS event_volunteers (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        uid TEXT,
        name TEXT,
        email TEXT,
        role TEXT,
        status TEXT DEFAULT 'assigned',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Event Budgets table
    db.run(`
      CREATE TABLE IF NOT EXISTS event_budgets (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        category TEXT,
        allocated REAL DEFAULT 0,
        spent REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Event Ledger table
    db.run(`
      CREATE TABLE IF NOT EXISTS event_ledger (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        type TEXT,
        amount REAL DEFAULT 0,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Audit Logs table
    db.run(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        performed_by TEXT,
        details TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  });
}

initSchema();

module.exports = {
  db,
  dbRun,
  dbGet,
  dbAll
};
