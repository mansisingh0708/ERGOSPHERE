"""
Quick script to test the RAG Q&A endpoint locally.
Run: python test_ask.py
"""

import urllib.request
import json

question = "What poetry books are available?"

data = json.dumps({'question': question}).encode()
req = urllib.request.Request(
    'http://127.0.0.1:8000/api/books/ask/',
    data=data,
    headers={'Content-Type': 'application/json'}
)

try:
    res = urllib.request.urlopen(req, timeout=30)
    result = json.loads(res.read().decode())
    print("Answer:", result.get('answer'))
    print("Sources:", [s['title'] for s in result.get('sources', [])])
except urllib.error.HTTPError as e:
    print("Error:", e.read().decode())
except Exception as e:
    print("Failed:", e)
