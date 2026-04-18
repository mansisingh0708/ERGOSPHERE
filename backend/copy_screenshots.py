"""
Copy screenshot files from browser captures to the screenshots/ folder.
Run this once after taking screenshots to set up the README images.
"""

import shutil
import os

SCREENSHOTS_DIR = os.path.join(os.path.dirname(__file__), '..', 'screenshots')

# map source -> destination
# replace source paths with actual screenshot file paths
copies = {}  # e.g. {'path/to/capture.png': 'dashboard.png'}

for src, name in copies.items():
    dst = os.path.join(SCREENSHOTS_DIR, name)
    if os.path.exists(src):
        shutil.copy2(src, dst)
        print(f"✓ {name}")
    else:
        print(f"✗ Not found: {src}")
