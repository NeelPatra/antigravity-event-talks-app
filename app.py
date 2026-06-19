from flask import Flask, render_template, jsonify
import requests
import xml.etree.ElementTree as ET
import re
from datetime import datetime

app = Flask(__name__)

# Namespace for Atom feeds
ns = {'atom': 'http://www.w3.org/2005/Atom'}

def extract_title_from_html(html_content, category):
    # Remove HTML tags to work with plain text
    clean_text = re.sub(r'<[^>]+>', '', html_content)
    clean_text = re.sub(r'\s+', ' ', clean_text).strip()
    
    if not clean_text:
        return f"BigQuery {category} Update"
        
    # Split on first sentence
    sentences = re.split(r'\.(?:\s|$)', clean_text)
    first_sentence = sentences[0].strip() if sentences else clean_text
    
    # Clean up any residual double quotes
    first_sentence = first_sentence.replace('"', '').replace('"', '')
    
    # Truncate at word boundary if it's too long
    max_len = 120
    if len(first_sentence) > max_len:
        truncated = first_sentence[:max_len-3]
        last_space = truncated.rfind(' ')
        if last_space != -1 and last_space > max_len // 2:
            first_sentence = truncated[:last_space] + "..."
        else:
            first_sentence = truncated + "..."
            
    if not first_sentence:
        return f"BigQuery {category} Update"
        
    return first_sentence

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }
    
    response = requests.get(url, headers=headers, timeout=15)
    if response.status_code != 200:
        raise Exception(f"Failed to fetch feed: HTTP {response.status_code}")
    
    root = ET.fromstring(response.content)
    
    parsed_entries = []
    # Loop over Atom entry items in the XML feed
    for entry in root.findall('atom:entry', ns):
        day_title_el = entry.find('atom:title', ns)
        day_title = day_title_el.text if day_title_el is not None else "Unknown Date"
        
        updated_el = entry.find('atom:updated', ns)
        updated_text = updated_el.text if updated_el is not None else ""
        
        # Format updated date nicely
        formatted_date = ""
        if updated_text:
            try:
                dt_str = updated_text.replace('Z', '+00:00')
                dt = datetime.fromisoformat(dt_str)
                formatted_date = dt.strftime('%B %d, %Y')
            except Exception:
                formatted_date = day_title
        else:
            formatted_date = day_title
            
        content_el = entry.find('atom:content', ns)
        content_text = content_el.text if content_el is not None else ""
        
        link_el = entry.find("atom:link[@rel='alternate']", ns)
        if link_el is None:
            link_el = entry.find("atom:link", ns)
        link_href = link_el.attrib.get('href', '') if link_el is not None else 'https://cloud.google.com/bigquery/docs/release-notes'
        
        id_el = entry.find('atom:id', ns)
        id_text = id_el.text if id_el is not None else link_href
        
        # Split entry by h3 tags to isolate multiple updates in a single day
        parts = re.split(r'(<h3>.*?</h3>)', content_text)
        
        if len(parts) <= 1:
            # Single update for the day
            category = "General"
            title = extract_title_from_html(content_text, category)
            parsed_entries.append({
                'id': id_text,
                'title': title,
                'updated': updated_text,
                'formatted_date': formatted_date,
                'content': content_text,
                'category': category,
                'link': link_href
            })
        else:
            current_category = "General"
            sub_index = 0
            for part in parts:
                part_stripped = part.strip()
                if not part_stripped:
                    continue
                
                # Check if this part is a header
                header_match = re.match(r'<h3>(.*?)</h3>', part_stripped, re.IGNORECASE)
                if header_match:
                    current_category = header_match.group(1).strip()
                else:
                    # This is the body content following the header
                    title = extract_title_from_html(part_stripped, current_category)
                    unique_id = f"{id_text}_{sub_index}"
                    
                    # Construct specific link if it has anchor
                    # Often the anchor is the formatted date like #June_08_2026
                    anchor_date = day_title.replace(' ', '_').replace(',', '')
                    specific_link = f"https://cloud.google.com/bigquery/docs/release-notes#{anchor_date}"
                    
                    parsed_entries.append({
                        'id': unique_id,
                        'title': title,
                        'updated': updated_text,
                        'formatted_date': formatted_date,
                        'content': part_stripped,
                        'category': current_category,
                        'link': specific_link
                    })
                    sub_index += 1
                    
    return parsed_entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    try:
        notes = fetch_and_parse_feed()
        return jsonify({
            'status': 'success',
            'data': notes,
            'count': len(notes)
        })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
