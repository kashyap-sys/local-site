const db = require('../database/db');
const crypto = require('crypto');

class WordPressSite {
  static encrypt(text) {
    const algorithm = 'aes-256-cbc';
    const key = Buffer.from(process.env.ENCRYPTION_KEY || 'default-key-must-be-32-chars!!', 'utf-8').slice(0, 32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return iv.toString('hex') + ':' + encrypted;
  }

  static decrypt(text) {
    try {
      const algorithm = 'aes-256-cbc';
      const key = Buffer.from(process.env.ENCRYPTION_KEY || 'default-key-must-be-32-chars!!', 'utf-8').slice(0, 32);
      const parts = text.split(':');
      const iv = Buffer.from(parts.shift(), 'hex');
      const encryptedText = parts.join(':');
      const decipher = crypto.createDecipheriv(algorithm, key, iv);
      let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return decrypted;
    } catch (error) {
      console.error('Decryption error:', error);
      return null;
    }
  }

  static create(siteData) {
    return new Promise((resolve, reject) => {
      const {
        site_name,
        site_url,
        auth_type,
        auth_credentials,
        api_endpoint,
        timeout_seconds = 30,
        max_retries = 3,
        retry_delay_ms = 1000
      } = siteData;

      const encryptedCredentials = this.encrypt(JSON.stringify(auth_credentials));

      const query = `
        INSERT INTO wordpress_sites
        (site_name, site_url, auth_type, auth_credentials, api_endpoint, timeout_seconds, max_retries, retry_delay_ms)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;

      db.run(
        query,
        [site_name, site_url, auth_type, encryptedCredentials, api_endpoint, timeout_seconds, max_retries, retry_delay_ms],
        function(err) {
          if (err) {
            reject(err);
          } else {
            // Initialize statistics for this site
            db.run(
              'INSERT INTO site_statistics (site_id) VALUES (?)',
              [this.lastID],
              (statErr) => {
                if (statErr) console.error('Error creating statistics:', statErr);
              }
            );
            resolve({ id: this.lastID, ...siteData });
          }
        }
      );
    });
  }

  static findAll(includeInactive = false) {
    return new Promise((resolve, reject) => {
      const query = includeInactive
        ? 'SELECT * FROM wordpress_sites ORDER BY created_at DESC'
        : 'SELECT * FROM wordpress_sites WHERE is_active = 1 ORDER BY created_at DESC';

      db.all(query, [], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          const sites = rows.map(site => ({
            ...site,
            auth_credentials: JSON.parse(this.decrypt(site.auth_credentials) || '{}')
          }));
          resolve(sites);
        }
      });
    });
  }

  static findById(id) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM wordpress_sites WHERE id = ?', [id], (err, row) => {
        if (err) {
          reject(err);
        } else if (row) {
          row.auth_credentials = JSON.parse(this.decrypt(row.auth_credentials) || '{}');
          resolve(row);
        } else {
          resolve(null);
        }
      });
    });
  }

  static update(id, updates) {
    return new Promise((resolve, reject) => {
      const allowedFields = ['site_name', 'site_url', 'auth_type', 'auth_credentials', 'api_endpoint', 'timeout_seconds', 'max_retries', 'retry_delay_ms', 'is_active'];
      const fields = [];
      const values = [];

      Object.keys(updates).forEach(key => {
        if (allowedFields.includes(key)) {
          fields.push(`${key} = ?`);
          if (key === 'auth_credentials') {
            values.push(this.encrypt(JSON.stringify(updates[key])));
          } else {
            values.push(updates[key]);
          }
        }
      });

      if (fields.length === 0) {
        return reject(new Error('No valid fields to update'));
      }

      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(id);

      const query = `UPDATE wordpress_sites SET ${fields.join(', ')} WHERE id = ?`;

      db.run(query, values, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ id, changes: this.changes });
        }
      });
    });
  }

  static delete(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM wordpress_sites WHERE id = ?', [id], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ id, deleted: this.changes > 0 });
        }
      });
    });
  }

  static toggleActive(id, isActive) {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE wordpress_sites SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [isActive ? 1 : 0, id],
        function(err) {
          if (err) {
            reject(err);
          } else {
            resolve({ id, is_active: isActive });
          }
        }
      );
    });
  }
}

module.exports = WordPressSite;
