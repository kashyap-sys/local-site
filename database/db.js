const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'wordpress_manager.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database');
    initDatabase();
  }
});

function initDatabase() {
  db.serialize(() => {
    // WordPress Sites table
    db.run(`
      CREATE TABLE IF NOT EXISTS wordpress_sites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        site_name TEXT NOT NULL,
        site_url TEXT NOT NULL UNIQUE,
        auth_type TEXT NOT NULL,
        auth_credentials TEXT NOT NULL,
        api_endpoint TEXT,
        timeout_seconds INTEGER DEFAULT 30,
        max_retries INTEGER DEFAULT 3,
        retry_delay_ms INTEGER DEFAULT 1000,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Connection Health Logs table
    db.run(`
      CREATE TABLE IF NOT EXISTS connection_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        site_id INTEGER NOT NULL,
        status TEXT NOT NULL,
        response_time_ms INTEGER,
        error_message TEXT,
        checked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (site_id) REFERENCES wordpress_sites(id) ON DELETE CASCADE
      )
    `);

    // Site Statistics table
    db.run(`
      CREATE TABLE IF NOT EXISTS site_statistics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        site_id INTEGER NOT NULL UNIQUE,
        total_checks INTEGER DEFAULT 0,
        successful_checks INTEGER DEFAULT 0,
        failed_checks INTEGER DEFAULT 0,
        avg_response_time_ms REAL DEFAULT 0,
        last_successful_check DATETIME,
        last_failed_check DATETIME,
        uptime_percentage REAL DEFAULT 100,
        FOREIGN KEY (site_id) REFERENCES wordpress_sites(id) ON DELETE CASCADE
      )
    `);

    // Active Sessions table (for saved logins)
    db.run(`
      CREATE TABLE IF NOT EXISTS active_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_token TEXT NOT NULL UNIQUE,
        site_id INTEGER NOT NULL,
        user_data TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME,
        FOREIGN KEY (site_id) REFERENCES wordpress_sites(id) ON DELETE CASCADE
      )
    `);

    console.log('Database tables initialized successfully');
  });
}

module.exports = db;
