"""Run by .github/workflows/film.yml: takes the film the admin page sent (film-job/), makes a full HD copy, a lighter one for
phones and a picture of it, adds them to the campaign on the site and commits that. Nothing in film-job/ is trusted."""
import glob, json, os, re, subprocess, sys, tempfile
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
MARK, LIST, MAX = 'export const CAMPAIGNS = ', 'assets/js/campaigns.js', 90 * 1024 * 1024  # GitHub takes files up to 100 MB

def run(*cmd, cwd=ROOT, get=False):
    return subprocess.run(cmd, cwd=cwd, check=True, text=True, stdout=subprocess.PIPE if get else None).stdout

job = json.load(open(f'{ROOT}/film-job/job.json', encoding='utf8'))
name, start, target = str(job['id']), float(job.get('start') or 0), str(job['target'])
by = re.sub(r"[^\w .'-]", '', str(job.get('by') or '')).strip()[:30]
if not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,80}', name): sys.exit('bad id')
if not 0 <= start <= 3600: sys.exit('bad start')
if not re.fullmatch(r'main|test-[a-z0-9-]{1,40}', target): sys.exit('bad target')

tmp = tempfile.mkdtemp()
film = f'{tmp}/original'
with open(film, 'wb') as out:
    for p in sorted(glob.glob(f'{ROOT}/film-job/part-*')):
        with open(p, 'rb') as part: out.write(part.read())

def look(path):
    """Its size as you see it (phones store some films lying on their side) and how long it is."""
    d = json.loads(run('ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_streams', '-show_format', '-of', 'json', path, get=True))
    s = d['streams'][0]
    return s['width'], s['height'], float(d['format']['duration'])

def encode(short, crf, rate, sound, to):
    # never enlarged; the shorter side at most `short`; even numbers, as H.264 wants them
    fit = f"scale='if(gt(iw,ih),-2,min({short},trunc(iw/2)*2))':'if(gt(iw,ih),min({short},trunc(ih/2)*2),-2)':flags=lanczos,format=yuv420p,setsar=1"
    run('ffmpeg', '-v', 'error', '-y', '-ss', str(start), '-i', film, '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-vf', fit, '-c:v', 'libx264', '-preset', 'medium',
        '-profile:v', 'high', '-crf', str(crf), '-maxrate', f'{rate}k', '-bufsize', f'{rate * 2}k', '-g', '60', '-c:a', 'aac', '-ac', '2', '-b:a', sound, '-movflags', '+faststart', to)

length = look(film)[2]
if start >= length - 0.5: start = 0.0
rate = min(5500, int(MAX * 0.9 * 8 / 1000 / (length - start)) - 160)  # a long film gets fewer bits, so it stays under the limit
if rate < 500: sys.exit('This film is too long for the website.')
mark = os.urandom(3).hex()
files = {'src': f'assets/video/{name}-{mark}.mp4', 'small': f'assets/video/{name}-{mark}-720.mp4', 'poster': f'assets/video/{name}-{mark}.webp'}
encode(1080, 23, rate, '160k', f'{tmp}/big.mp4')
encode(720, 24, min(2400, rate), '128k', f'{tmp}/small.mp4')
if os.path.getsize(f'{tmp}/big.mp4') > MAX: sys.exit('This film stays too big for the website.')
w, h, length = look(f'{tmp}/big.mp4')
run('ffmpeg', '-v', 'error', '-y', '-ss', str(min(1.5, length / 2)), '-i', f'{tmp}/big.mp4', '-frames:v', '1', '-vf', "scale='min(1600,iw)':-2", '-c:v', 'libwebp', '-quality', '80', f'{tmp}/poster.webp')

run('git', 'config', 'user.name', 'github-actions[bot]')
run('git', 'config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com')
for turn in range(4):  # the admin page may publish something at the same moment
    site = f'{tmp}/site{turn}'
    run('git', 'fetch', '-q', '--depth=1', 'origin', f'+refs/heads/{target}:refs/remotes/origin/{target}')
    run('git', 'worktree', 'add', '-q', '--detach', site, f'origin/{target}')
    text = open(f'{site}/{LIST}', encoding='utf8').read()
    a = text.index(MARK) + len(MARK)
    campaigns = json.loads(text[a:text.rindex(']') + 1])
    c = next((c for c in campaigns if c['id'] == name), None)
    if not c: sys.exit('The campaign is not on the site any more.')
    old = c.get('film') or {}
    credits = c.pop('credits')
    c['film'] = {**files, 'ratio': f'{w} / {h}'}
    c['credits'] = credits
    text = text[:a] + json.dumps(campaigns, indent=2, ensure_ascii=False) + ';\n'
    open(f'{site}/{LIST}', 'w', encoding='utf8').write(text)
    os.makedirs(f'{site}/assets/video', exist_ok=True)
    for key, made in (('src', 'big.mp4'), ('small', 'small.mp4'), ('poster', 'poster.webp')):
        with open(f'{tmp}/{made}', 'rb') as f, open(f'{site}/{files[key]}', 'wb') as t: t.write(f.read())
    for p in old.values():
        if re.fullmatch(r'assets/video/[\w.-]+', p) and p not in text and os.path.exists(f'{site}/{p}'): os.remove(f'{site}/{p}')
    run('python3', 'tools/stamp.py', cwd=site)
    run('git', 'add', '-A', cwd=site)
    run('git', 'commit', '-q', '-m', f'{by or "Admin"}: film of {c["title"]}', cwd=site)
    if subprocess.run(['git', 'push', '-q', 'origin', f'HEAD:refs/heads/{target}'], cwd=site).returncode == 0:
        print('done', files, w, h)
        break
else:
    sys.exit('Could not publish: the site kept changing.')
