"""Run before publishing: gives every script and stylesheet link the same version (?v=…), made from what is in the files,
so a phone that kept the old ones gets all the new ones at once, never a mix."""
import glob, hashlib, os, re
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
files = sorted(glob.glob(root + '/assets/js/*.js')) + sorted(glob.glob(root + '/assets/css/*.css')) + sorted(glob.glob(root + '/admin/*.js')) + sorted(glob.glob(root + '/admin/*.css'))
text = {f: open(f, encoding='utf8').read() for f in files}
bare = {f: re.sub(r'(\./(?:[\w-]+/)*[\w-]+\.js)\?v=\w+', r'\1', t) for f, t in text.items()}
v = hashlib.sha1(''.join(bare.values()).encode()).hexdigest()[:8]
for f, t in bare.items():
    new = re.sub(r'''(["'])(\.?\./(?:[\w-]+/)*[\w-]+\.js)\1''', rf'\1\2?v={v}\1', t) if f.endswith('.js') else t
    if new != text[f]: open(f, 'w', encoding='utf8').write(new)
page = open(root + '/index.html', encoding='utf8').read()
new = re.sub(r'(assets/(?:js|css)/[\w-]+\.(?:js|css))(?:\?v=\w+)?', rf'\1?v={v}', page)
if new != page: open(root + '/index.html', 'w', encoding='utf8').write(new)
page = open(root + '/admin/index.html', encoding='utf8').read()
new = re.sub(r'"(admin\.(?:js|css))(?:\?v=\w+)?"', rf'"\1?v={v}"', page)
if new != page: open(root + '/admin/index.html', 'w', encoding='utf8').write(new)
print('version', v)
