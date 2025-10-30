# WordPress Connection Management System

A comprehensive system to manage, monitor, and connect to multiple WordPress installations simultaneously with beautiful UI and robust features.

## Features

### 🔌 WordPress Site Configuration Storage
- Store multiple WordPress site configurations
- Support for multiple authentication methods:
  - Basic Authentication (Username/Password)
  - Bearer Token / JWT
  - API Keys
  - OAuth
- Configurable timeout settings and retry logic
- Encrypted credential storage

### 🔗 Connection Management System
- Connection pooling for multiple sites
- Real-time connection testing
- Automatic retry logic with exponential backoff
- Graceful error handling
- Live connection status monitoring

### 💓 Site Health Monitoring
- Automated health checks (configurable intervals)
- Response time tracking
- Uptime percentage calculation
- Error rate monitoring
- Real-time alerts for unreachable sites
- Comprehensive statistics dashboard

### ⚙️ Configuration Management
- Add/Edit/Delete WordPress sites
- Enable/Disable sites temporarily
- Export/Import site configurations
- Bulk operations support
- Configuration backup and migration

### 🎨 Beautiful Dashboard Interface
- Modern, responsive design
- Orange gradient color scheme with white accents
- Sidebar navigation
- Real-time status updates
- Comprehensive statistics
- Connection logs viewer

### 🚪 Smart Login System
- Create new WordPress connections
- Select from saved connections
- Auto-save connections for quick access
- Direct dashboard access after successful connection

## Installation

### Prerequisites
- Node.js 14+
- npm or yarn

### Setup

1. Clone the repository
```bash
git clone <repository-url>
cd local-site
```

2. Install dependencies
```bash
npm install
```

3. Configure environment variables
```bash
cp .env.example .env
# Edit .env with your settings
```

4. Start the server
```bash
npm start

# For development with auto-reload:
npm run dev
```

5. Open your browser
```
http://localhost:3000
```

## Usage

### Adding a WordPress Site

#### Method 1: New Connection (Login Page)
1. Open the application
2. Fill in the site details:
   - Site Name
   - Site URL
   - Authentication Type
   - Credentials
3. Check "Save this connection" to save for later
4. Click "Connect to WordPress"

#### Method 2: From Dashboard
1. Log into the dashboard
2. Click "Add Site" button
3. Fill in the site details
4. Click "Save Site"

### Managing Sites

**Edit Site:**
- Navigate to Sites view
- Click "Edit" button on any site card
- Update details and save

**Delete Site:**
- Navigate to Sites view
- Click the delete icon
- Confirm deletion

**Test Connection:**
- Click the "Test" button on any site
- View real-time connection status

**Enable/Disable Site:**
- Use the toggle in site settings
- Disabled sites won't be monitored

### Health Monitoring

The system automatically monitors all active sites every 5 minutes (configurable).

**View Health Status:**
- Navigate to "Health Monitor" view
- See real-time status of all sites
- View statistics and uptime percentages

**Manual Health Check:**
- Click "Run Health Check" button
- Get immediate status update

**View Logs:**
- Navigate to "Connection Logs" view
- See detailed history of all connections
- Filter by site, status, or time

### Export/Import

**Export Configuration:**
1. Go to Settings
2. Click "Export Configuration"
3. Download JSON file with all site configs

**Import Configuration:**
1. Go to Settings
2. Click "Import Configuration"
3. Select previously exported JSON file
4. Sites will be imported automatically

## API Documentation

### Sites Endpoints

**GET /api/sites**
- Get all sites with statistics
- Query: `include_inactive=true` to include disabled sites

**POST /api/sites**
- Create new site
- Body: Site configuration object

**GET /api/sites/:id**
- Get single site details with logs

**PUT /api/sites/:id**
- Update site configuration

**DELETE /api/sites/:id**
- Delete site

**PATCH /api/sites/:id/toggle**
- Toggle site active status

**POST /api/sites/:id/test**
- Test connection to site

**POST /api/sites/:id/connect**
- Establish connection to site

**POST /api/sites/:id/request**
- Make authenticated API request to WordPress

### Health Endpoints

**GET /api/health/status**
- Get overall health status of all sites

**POST /api/health/check**
- Trigger manual health check

**GET /api/health/statistics**
- Get detailed statistics for all sites

**GET /api/health/logs**
- Get recent connection logs
- Query: `limit=100` to set number of logs

**PUT /api/health/thresholds**
- Update alert thresholds

**GET /api/health/monitor/status**
- Get monitoring service status

**POST /api/health/monitor/start**
- Start health monitoring

**POST /api/health/monitor/stop**
- Stop health monitoring

### Import/Export Endpoints

**GET /api/export**
- Export all site configurations

**POST /api/import**
- Import site configurations
- Body: `{ sites: [...] }`

## Database Schema

### wordpress_sites
- Site configurations
- Authentication credentials (encrypted)
- Connection settings
- Active/inactive status

### connection_logs
- Connection attempt records
- Response times
- Error messages
- Timestamps

### site_statistics
- Aggregated statistics per site
- Uptime calculations
- Average response times
- Success/failure counts

### active_sessions
- User session management
- Site connections tracking

## Architecture

### Backend
- **Express.js** - Web framework
- **SQLite** - Database
- **Node-cron** - Scheduled health checks
- **Axios** - HTTP client for WordPress API
- **Bcrypt** - Credential encryption

### Frontend
- **Vanilla JavaScript** - No framework dependencies
- **CSS3** - Modern styling with gradients
- **Font Awesome** - Icons
- **Fetch API** - REST API communication

## Security Features

- Encrypted credential storage (AES-256-CBC)
- Environment-based configuration
- SQL injection prevention
- Input validation
- Secure password handling
- No credentials sent to frontend

## Configuration

### Environment Variables

```env
PORT=3000                           # Server port
JWT_SECRET=your-secret-key          # JWT secret (future use)
ENCRYPTION_KEY=32-char-key          # Credential encryption key
NODE_ENV=development                # Environment
```

### Health Monitoring Settings

Configure in Settings view:
- Check Interval (minutes)
- Response Time Warning (ms)
- Response Time Critical (ms)
- Uptime Warning Threshold (%)

## Troubleshooting

### Connection Issues

**Site not connecting:**
1. Verify WordPress site URL is correct
2. Check authentication credentials
3. Ensure WordPress REST API is enabled
4. Check for CORS issues
5. Verify network connectivity

**Slow response times:**
1. Increase timeout settings
2. Check server performance
3. Review network latency

### Database Issues

**Database locked:**
- Restart the application
- Check for multiple instances running

**Missing tables:**
- Delete database file and restart
- Tables will be recreated automatically

## Development

### Project Structure
```
local-site/
├── database/          # Database initialization
├── models/           # Data models
├── routes/           # API routes
├── services/         # Business logic
├── public/           # Frontend files
│   ├── css/         # Stylesheets
│   ├── js/          # JavaScript
│   └── index.html   # Main HTML
├── server.js        # Express server
└── package.json     # Dependencies
```

### Adding Features

1. **New API Endpoint:**
   - Add route in `/routes`
   - Implement logic in `/services`
   - Update frontend in `/public/js/app.js`

2. **New View:**
   - Add HTML in `index.html`
   - Add styles in `styles.css`
   - Add logic in `app.js`

## Contributing

1. Fork the repository
2. Create feature branch
3. Make changes
4. Test thoroughly
5. Submit pull request

## License

MIT License - Feel free to use for personal or commercial projects

## Support

For issues or questions:
1. Check troubleshooting section
2. Review API documentation
3. Open an issue on GitHub

## Future Enhancements

- [ ] Multi-user support with authentication
- [ ] Advanced analytics and reporting
- [ ] Email/SMS alerts
- [ ] Plugin management integration
- [ ] Content synchronization
- [ ] Automated backups
- [ ] Custom dashboards
- [ ] Mobile app

## Credits

Built with ❤️ for WordPress developers and site administrators.
