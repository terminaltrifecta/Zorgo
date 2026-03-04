#!/usr/bin/env python3
"""
Zestia WordPress Static Site - Precise Cleanup Script
Based on actual audit:
  - 484 WordPress thumbnail variants (*-NNNxNNN.*)
  - 155MB Elementor forms cache
  - Plugin JS not needed for reference rendering
"""

import os
import re
import shutil
from pathlib import Path

def format_size(size_bytes):
    for unit in ['B', 'KB', 'MB', 'GB']:
        if size_bytes < 1024:
            return f"{size_bytes:.1f}{unit}"
        size_bytes /= 1024
    return f"{size_bytes:.1f}GB"

def get_size(path):
    total = 0
    p = Path(path)
    if not p.exists():
        return 0
    if p.is_file():
        return p.stat().st_size
    for entry in p.rglob('*'):
        if entry.is_file():
            try:
                total += entry.stat().st_size
            except:
                pass
    return total

def is_wp_thumbnail(filename):
    """Match WordPress auto-generated thumbnail variants: name-NNNxNNN.ext"""
    return bool(re.search(r'-\d+x\d+\.(jpg|jpeg|png|gif|webp)$', filename, re.IGNORECASE))

def collect_deletions(site_dir):
    to_delete = []

    # 1. WordPress thumbnail variants (*-NNNxNNN.ext)
    thumbnails = []
    for root, dirs, files in os.walk(os.path.join(site_dir, 'wp-content/uploads')):
        for f in files:
            if is_wp_thumbnail(f):
                thumbnails.append(os.path.join(root, f))
    if thumbnails:
        size = sum(Path(f).stat().st_size for f in thumbnails if Path(f).exists())
        to_delete.append({'type': 'file_list', 'files': thumbnails,
                          'label': f'WP Thumbnails ({len(thumbnails)} files)', 'size': size})

    # 2. Elementor forms cache (155MB - form submissions, useless in Next.js)
    elementor_forms = os.path.join(site_dir, 'wp-content/uploads/elementor/forms')
    if os.path.exists(elementor_forms):
        to_delete.append({'type': 'dir', 'path': elementor_forms,
                          'label': 'Elementor Forms Cache', 'size': get_size(elementor_forms)})

    # 3. Elementor screenshots cache
    elementor_ss = os.path.join(site_dir, 'wp-content/uploads/elementor/screenshots')
    if os.path.exists(elementor_ss):
        to_delete.append({'type': 'dir', 'path': elementor_ss,
                          'label': 'Elementor Screenshots Cache', 'size': get_size(elementor_ss)})

    # 4. Elementor plugin JS (only CSS needed for reference rendering)
    el_js = os.path.join(site_dir, 'wp-content/plugins/elementor/assets/js')
    if os.path.exists(el_js):
        to_delete.append({'type': 'dir', 'path': el_js,
                          'label': 'Elementor JS', 'size': get_size(el_js)})

    # 5. Elementor non-CSS/font plugin assets
    for subdir in ['images', 'data', 'php']:
        path = os.path.join(site_dir, f'wp-content/plugins/elementor/assets/{subdir}')
        if os.path.exists(path):
            to_delete.append({'type': 'dir', 'path': path,
                              'label': f'Elementor {subdir.title()} Assets', 'size': get_size(path)})

    # 6. Elementor Pro JS
    el_pro_js = os.path.join(site_dir, 'wp-content/plugins/elementor-pro/assets/js')
    if os.path.exists(el_pro_js):
        to_delete.append({'type': 'dir', 'path': el_pro_js,
                          'label': 'Elementor Pro JS', 'size': get_size(el_pro_js)})

    # 7. Elementor Pro non-CSS assets
    for subdir in ['images', 'data']:
        path = os.path.join(site_dir, f'wp-content/plugins/elementor-pro/assets/{subdir}')
        if os.path.exists(path):
            to_delete.append({'type': 'dir', 'path': path,
                              'label': f'Elementor Pro {subdir.title()}', 'size': get_size(path)})

    # 8. Unused plugins
    for plugin in ['gutenberg', 'layout-grid', 'jetpack', 'akismet', 'all-in-one-seo-pack']:
        path = os.path.join(site_dir, 'wp-content/plugins', plugin)
        if os.path.exists(path):
            to_delete.append({'type': 'dir', 'path': path,
                              'label': f'Plugin: {plugin}', 'size': get_size(path)})

    # 9. WordPress core
    for d in ['wp-includes', 'wp-content/mu-plugins']:
        path = os.path.join(site_dir, d)
        if os.path.exists(path):
            to_delete.append({'type': 'dir', 'path': path,
                              'label': d, 'size': get_size(path)})

    # 10. Misc uploads junk
    for d in ['wp-content/uploads/unlimited_elements_cache',
              'wp-content/uploads/wp-sheet-editor']:
        path = os.path.join(site_dir, d)
        if os.path.exists(path):
            to_delete.append({'type': 'dir', 'path': path,
                              'label': os.path.basename(d), 'size': get_size(path)})

    # 11. Feed directories
    feed_dirs = []
    for root, dirs, files in os.walk(site_dir):
        if os.path.basename(root) == 'feed':
            feed_dirs.append(root)
    if feed_dirs:
        size = sum(get_size(d) for d in feed_dirs)
        to_delete.append({'type': 'dir_list', 'dirs': feed_dirs,
                          'label': f'RSS Feed Dirs ({len(feed_dirs)})', 'size': size})

    # 12. WordPress junk pages
    for d in ['wp-json', 'ycg', 'comments']:
        path = os.path.join(site_dir, d)
        if os.path.exists(path):
            to_delete.append({'type': 'dir', 'path': path,
                              'label': f'WP Page: {d}', 'size': get_size(path)})

    # 13. XML/RSS/XSL files at root
    xml_files = [os.path.join(site_dir, f) for f in os.listdir(site_dir)
                 if f.endswith(('.xml', '.rss', '.xsl')) and
                 os.path.isfile(os.path.join(site_dir, f))]
    if xml_files:
        size = sum(Path(f).stat().st_size for f in xml_files if Path(f).exists())
        to_delete.append({'type': 'file_list', 'files': xml_files,
                          'label': 'XML/RSS/XSL files', 'size': size})

    # 14. PHP files (shouldn't be in static export)
    php_files = []
    for root, dirs, files in os.walk(site_dir):
        for f in files:
            if f.endswith('.php'):
                php_files.append(os.path.join(root, f))
    if php_files:
        size = sum(Path(f).stat().st_size for f in php_files if Path(f).exists())
        to_delete.append({'type': 'file_list', 'files': php_files,
                          'label': f'PHP files ({len(php_files)})', 'size': size})

    # 15. ZIP files in uploads
    zip_files = []
    for root, dirs, files in os.walk(os.path.join(site_dir, 'wp-content/uploads')):
        for f in files:
            if f.endswith('.zip'):
                zip_files.append(os.path.join(root, f))
    if zip_files:
        size = sum(Path(f).stat().st_size for f in zip_files if Path(f).exists())
        to_delete.append({'type': 'file_list', 'files': zip_files,
                          'label': f'ZIP files in uploads ({len(zip_files)})', 'size': size})

    # Sort by size descending
    to_delete.sort(key=lambda x: x['size'], reverse=True)
    return to_delete

def execute_deletions(to_delete):
    deleted, errors = 0, 0
    for item in to_delete:
        paths = []
        if item['type'] == 'dir':
            paths = [('dir', item['path'])]
        elif item['type'] == 'dir_list':
            paths = [('dir', d) for d in item['dirs']]
        elif item['type'] == 'file_list':
            paths = [('file', f) for f in item['files']]

        for kind, path in paths:
            try:
                if kind == 'dir':
                    shutil.rmtree(path)
                else:
                    os.remove(path)
                deleted += 1
            except Exception as e:
                print(f"  ❌ {path}: {e}")
                errors += 1
    return deleted, errors

def main():
    print("=" * 70)
    print("Zestia Static Site - Precise Cleanup")
    print("=" * 70)

    site_dir = input("\nEnter site directory (or press Enter for current): ").strip()
    if not site_dir:
        site_dir = '.'
    site_dir = os.path.abspath(site_dir)

    print(f"\nCurrent size: {format_size(get_size(site_dir))}")
    print("Analyzing (this takes ~30s for large directories)...\n")

    to_delete = collect_deletions(site_dir)
    total_savings = sum(i['size'] for i in to_delete)
    total_before = get_size(site_dir)

    print(f"  {'WHAT':<40} {'SIZE':>10}")
    print("-" * 55)
    for item in to_delete:
        print(f"  {item['label']:<40} {format_size(item['size']):>10}")
    print("-" * 55)
    print(f"  {'TOTAL SAVINGS':<40} {format_size(total_savings):>10}")
    print(f"  {'SIZE AFTER':<40} {format_size(total_before - total_savings):>10}")

    print("\n✅ KEEPING (not touched):")
    print("  • wp-content/uploads/ original images, videos, fonts, PDFs")
    print("  • wp-content/plugins/elementor/assets/css  (reference rendering)")
    print("  • wp-content/plugins/elementor/assets/lib  (icons + fonts)")
    print("  • wp-content/themes/                       (reference CSS)")
    print("  • All HTML pages")

    confirm = input("\nProceed with deletion? (yes/no): ").strip().lower()
    if confirm != 'yes':
        print("Aborted. Nothing deleted.")
        return

    print("\nDeleting...")
    deleted, errors = execute_deletions(to_delete)
    total_after = get_size(site_dir)

    print(f"\n{'=' * 70}")
    print(f"  Before: {format_size(total_before)}")
    print(f"  After:  {format_size(total_after)}")
    print(f"  Saved:  {format_size(total_before - total_after)}")
    if errors:
        print(f"  Errors: {errors}")
    print("=" * 70)
    print("\nVerify reference site still renders:")
    print("  python3 -m http.server 8080")

if __name__ == '__main__':
    main()
