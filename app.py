from flask import Flask, render_template, jsonify, request
import requests
import xml.etree.ElementTree as ET
import re
import time

app = Flask(__name__)

# Simple in-memory cache for parsed release notes
cache = {
    'data': None,
    'last_updated': 0
}
CACHE_TTL = 300  # 5 minutes cache TTL

def clean_html_tags(text):
    """Clean HTML tags and replace common entities for plain text representation."""
    if not text:
        return ""
    # Strip HTML tags
    clean = re.sub(r'<[^>]+>', '', text)
    # Decode basic HTML entities
    clean = clean.replace('&nbsp;', ' ').replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"')
    # Collapse multiple whitespaces and newlines
    clean = re.sub(r'\s+', ' ', clean)
    return clean.strip()

def fetch_and_parse_feed(force_refresh=False):
    """Fetch the BigQuery release notes XML feed and parse it into a clean JSON structure."""
    current_time = time.time()
    
    # Return cached data if valid and refresh not forced
    if cache['data'] and (current_time - cache['last_updated'] < CACHE_TTL) and not force_refresh:
        return cache['data'], False

    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    try:
        response = requests.get(url, timeout=10)
        response.raise_for_status()
    except Exception as e:
        # Fallback to cached data if request fails
        if cache['data']:
            return cache['data'], True
        raise e

    xml_data = response.content
    root = ET.fromstring(xml_data)
    namespace = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    
    # Iterate through all entries in the feed
    for entry in root.findall('atom:entry', namespace):
        title = entry.find('atom:title', namespace).text
        updated = entry.find('atom:updated', namespace).text
        
        link_elem = entry.find('atom:link[@rel="alternate"]', namespace)
        link = link_elem.get('href') if link_elem is not None else ""
        
        content_elem = entry.find('atom:content', namespace)
        content_html = content_elem.text if content_elem is not None else ""
        
        # Split content_html by <h3> tags to isolate specific updates (Feature, Issue, Announcement, etc.)
        parts = re.split(r'<h3>(.*?)</h3>', content_html)
        updates = []
        
        if len(parts) > 1:
            for i in range(1, len(parts), 2):
                update_type = parts[i].strip()
                update_content_html = parts[i+1].strip() if i+1 < len(parts) else ""
                
                # Extract clean text representation for tweeting
                update_text = clean_html_tags(update_content_html)
                
                updates.append({
                    'type': update_type,
                    'content_html': update_content_html,
                    'text': update_text
                })
        else:
            # Fallback if no <h3> tags are found in the content
            update_text = clean_html_tags(content_html)
            updates.append({
                'type': 'Update',
                'content_html': content_html,
                'text': update_text
            })
            
        entries.append({
            'date': title,
            'updated': updated,
            'link': link,
            'updates': updates
        })
        
    cache['data'] = entries
    cache['last_updated'] = current_time
    return entries, False

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def release_notes_api():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data, is_stale = fetch_and_parse_feed(force_refresh)
        return jsonify({
            'status': 'success',
            'data': data,
            'is_stale_fallback': is_stale,
            'last_updated': cache['last_updated']
        })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
