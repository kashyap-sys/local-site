const db = require('../database/db');

class ConnectionLog {
  static create(logData) {
    return new Promise((resolve, reject) => {
      const { site_id, status, response_time_ms, error_message } = logData;

      const query = `
        INSERT INTO connection_logs (site_id, status, response_time_ms, error_message)
        VALUES (?, ?, ?, ?)
      `;

      db.run(query, [site_id, status, response_time_ms, error_message], function(err) {
        if (err) {
          reject(err);
        } else {
          // Update site statistics
          ConnectionLog.updateStatistics(site_id, status, response_time_ms);
          resolve({ id: this.lastID, ...logData });
        }
      });
    });
  }

  static updateStatistics(site_id, status, response_time_ms) {
    db.get('SELECT * FROM site_statistics WHERE site_id = ?', [site_id], (err, stats) => {
      if (err || !stats) {
        console.error('Error fetching statistics:', err);
        return;
      }

      const total_checks = stats.total_checks + 1;
      const successful_checks = status === 'success' ? stats.successful_checks + 1 : stats.successful_checks;
      const failed_checks = status === 'error' ? stats.failed_checks + 1 : stats.failed_checks;

      // Calculate new average response time
      const avg_response_time_ms = status === 'success' && response_time_ms
        ? ((stats.avg_response_time_ms * stats.successful_checks) + response_time_ms) / successful_checks
        : stats.avg_response_time_ms;

      const uptime_percentage = (successful_checks / total_checks) * 100;

      const updateQuery = `
        UPDATE site_statistics
        SET total_checks = ?,
            successful_checks = ?,
            failed_checks = ?,
            avg_response_time_ms = ?,
            uptime_percentage = ?,
            ${status === 'success' ? 'last_successful_check = CURRENT_TIMESTAMP' : 'last_failed_check = CURRENT_TIMESTAMP'}
        WHERE site_id = ?
      `;

      db.run(
        updateQuery,
        [total_checks, successful_checks, failed_checks, avg_response_time_ms, uptime_percentage, site_id],
        (updateErr) => {
          if (updateErr) {
            console.error('Error updating statistics:', updateErr);
          }
        }
      );
    });
  }

  static findBySiteId(site_id, limit = 50) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT * FROM connection_logs
        WHERE site_id = ?
        ORDER BY checked_at DESC
        LIMIT ?
      `;

      db.all(query, [site_id, limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  static getRecentLogs(limit = 100) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT cl.*, ws.site_name, ws.site_url
        FROM connection_logs cl
        JOIN wordpress_sites ws ON cl.site_id = ws.id
        ORDER BY cl.checked_at DESC
        LIMIT ?
      `;

      db.all(query, [limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  static getStatistics(site_id) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM site_statistics WHERE site_id = ?', [site_id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row || {});
        }
      });
    });
  }

  static getAllStatistics() {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT ss.*, ws.site_name, ws.site_url, ws.is_active
        FROM site_statistics ss
        JOIN wordpress_sites ws ON ss.site_id = ws.id
        ORDER BY ws.site_name
      `;

      db.all(query, [], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  static deleteOldLogs(daysToKeep = 30) {
    return new Promise((resolve, reject) => {
      const query = `
        DELETE FROM connection_logs
        WHERE checked_at < datetime('now', '-' || ? || ' days')
      `;

      db.run(query, [daysToKeep], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ deleted: this.changes });
        }
      });
    });
  }
}

module.exports = ConnectionLog;
