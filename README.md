# Karnataka Investment Radar 

An interactive web application providing real-time tracking of capital deployment, infrastructure projects, and growth across Karnataka districts. Built with Vanilla JS, Leaflet.js, and a Vercel Serverless backend.

## Features

- **Interactive Map**: Displays all districts of Karnataka using a clean, modern CartoDB base map and GeoJSON boundary data.
- **Real-Time News**: Fetches the latest investment, growth, and infrastructure news for any selected district.
- **Glassmorphic UI**: Beautiful dark/light mode adaptable interface with smooth animations and subtle blur effects.

## Architecture

1. **Frontend**: Pure Vanilla HTML/CSS/JS deployed statically. It uses [Leaflet.js](https://leafletjs.com/) to render an interactive map. When a user clicks a district, the app sends a request to our serverless backend. Theme responds to system preferences automatically.
2. **Backend**: A Vercel Serverless Function (`/api/news.js`) acts as a fast, auto-scaling API endpoint to fetch and parse external RSS data.

### Why a Serverless Proxy is Required

The news data is sourced from Google News RSS feeds. Browsers strictly enforce CORS (Cross-Origin Resource Sharing) policies. If the frontend (running on our domain) tries to `fetch()` data directly from `news.google.com`, the request will be blocked because Google does not send `Access-Control-Allow-Origin: *` headers for their RSS feeds. 

By proxying the request through our own Serverless Function (`api/news.js`), the backend makes the request to Google (servers are not bound by CORS), receives the XML data, parses it, and then returns JSON to our frontend with the correct CORS headers attached.

### How RSS Parsing Works

The backend dynamically constructs a Google News search query such as:
\`\`\`text
https://news.google.com/rss/search?q=Bengaluru Karnataka
\`\`\`

The server receives an XML response which is natively difficult to traverse compared to JSON. To simplify this, we use the `rss-parser` npm package. It automatically extracts standard RSS fields (`item`, `title`, `link`, `pubDate`) and converts the XML feed into a structured, easy-to-use JavaScript Object (JSON format), which we then filter and send to the frontend.

*Powered by OpenStreetMap, CARTO Maps, and Google News RSS.*
