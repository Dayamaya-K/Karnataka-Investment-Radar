const Parser = require('rss-parser');

const parser = new Parser({
    customFields: {
        item: ['source']
    }
});

module.exports = async function handler(req, res) {
    // CORS Headers
    res.setHeader('Access-Control-Allow-Credentials', true);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader(
        'Access-Control-Allow-Headers',
        'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
    );

    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    const { district } = req.query;

    if (!district) {
        return res.status(400).json({ error: 'District parameter is required' });
    }

    try {
        // We use a Vercel Serverless Function as a proxy to fetch Google News RSS.
        // This is required because fetching directly from the browser would result in CORS (Cross-Origin Resource Sharing) errors,
        // as Google News does not send the appropriate headers allowing our frontend domain to read the data.

        const query = `${district} Karnataka (investment OR project OR funding OR infrastructure OR expansion OR factory OR industry OR technology OR industrial park OR data center OR GDP OR growth)`;
        const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;

        // Fetch and parse the RSS feed
        // rss-parser automatically handles the XML parsing and gives us a structured JavaScript object.
        const feed = await parser.parseURL(url);

        // Extract the top 6 articles
        const articles = feed.items.slice(0, 6).map(item => ({
            title: item.title,
            link: item.link,
            pubDate: item.pubDate,
            source: item.source || 'Google News'
        }));

        res.status(200).json({ articles });
    } catch (error) {
        console.error('Error fetching news:', error);
        res.status(500).json({ error: 'Failed to fetch news' });
    }
}
