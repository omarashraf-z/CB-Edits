"""Run by .github/workflows/film.yml: takes the films the admin page sent (film-job/), makes a full HD copy of each, a lighter one
for phones and a picture of it, adds them to their campaign on the site and commits that. Nothing in film-job/ is trusted."""
import glob, json, os, random, re, subprocess, sys, tempfile, time
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
MARK, LIST, MAX = 'export const CAMPAIGNS = ', 'assets/js/campaigns.js', 90 * 1024 * 1024  # GitHub takes files up to 100 MB

def run(*cmd, cwd=ROOT, get=False):
    return subprocess.run(cmd, cwd=cwd, check=True, text=True, stdout=subprocess.PIPE if get else None).stdout

job = json.load(open(f'{ROOT}/film-job/job.json', encoding='utf8'))
target = str(job['target'])
by = re.sub(r"[^\w .'-]", '', str(job.get('by') or '')).strip()[:30] or 'Admin'
if not re.fullmatch(r'main|test-[a-z0-9-]{1,40}', target): sys.exit('bad target')
tmp = tempfile.mkdtemp()

def look(path):
    """Its size as you see it (phones store some films lying on their side) and how long it is."""
    d = json.loads(run('ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_streams', '-show_format', '-of', 'json', path, get=True))
    s = d['streams'][0]
    return s['width'], s['height'], float(d['format']['duration'])

def encode(film, start, short, crf, rate, sound, to):
    # never enlarged; the shorter side at most `short`; even numbers, as H.264 wants them
    fit = f"scale='if(gt(iw,ih),-2,min({short},trunc(iw/2)*2))':'if(gt(iw,ih),min({short},trunc(ih/2)*2),-2)':flags=lanczos,format=yuv420p,setsar=1"
    run('ffmpeg', '-v', 'error', '-y', '-ss', str(start), '-i', film, '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-vf', fit, '-c:v', 'libx264', '-preset', 'medium',
        '-profile:v', 'high', '-crf', str(crf), '-maxrate', f'{rate}k', '-bufsize', f'{rate * 2}k', '-g', '60', '-c:a', 'aac', '-ac', '2', '-b:a', sound, '-movflags', '+faststart', to)

def make(campaign, film, start, n):
    """One film: the copies, then the campaign's list on the site."""
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,80}', campaign) or not re.fullmatch(r'[a-z0-9]{4,12}', film): raise ValueError('bad id')
    if not 0 <= start <= 3600: raise ValueError('bad start')
    here = f'{tmp}/{n}'; os.mkdir(here)
    with open(f'{here}/original', 'wb') as out:
        for p in sorted(glob.glob(f'{ROOT}/film-job/{film}/part-*')):
            with open(p, 'rb') as part: out.write(part.read())
            os.remove(p)  # room for the next one
    length = look(f'{here}/original')[2]
    if start >= length - 0.5: start = 0.0
    rate = min(5500, int(MAX * 0.9 * 8 / 1000 / (length - start)) - 160)  # a long film gets fewer bits, so it stays under the limit
    if rate < 500: raise ValueError('too long for the website')
    encode(f'{here}/original', start, 1080, 23, rate, '160k', f'{here}/big.mp4')
    encode(f'{here}/original', start, 720, 24, min(2400, rate), '128k', f'{here}/small.mp4')
    os.remove(f'{here}/original')
    if os.path.getsize(f'{here}/big.mp4') > MAX: raise ValueError('stays too big for the website')
    w, h, length = look(f'{here}/big.mp4')
    # a picture that looks like the film: the most typical one of its first seconds, never just black
    run('ffmpeg', '-v', 'error', '-y', '-ss', str(min(1.5, length / 4)), '-t', '12', '-i', f'{here}/big.mp4', '-vf', "blackframe=0,metadata=select:key=lavfi.blackframe.pblack:value=80:function=less,thumbnail=150,scale='min(1600,iw)':-2", '-frames:v', '1', '-c:v', 'libwebp', '-quality', '80', f'{here}/poster.webp')
    if not os.path.exists(f'{here}/poster.webp'): run('ffmpeg', '-v', 'error', '-y', '-ss', str(length / 2), '-i', f'{here}/big.mp4', '-frames:v', '1', '-vf', "scale='min(1600,iw)':-2", '-c:v', 'libwebp', '-quality', '80', f'{here}/poster.webp')
    base = f'assets/video/{campaign}-{film}'
    files = {'src': f'{base}.mp4', 'small': f'{base}-720.mp4', 'poster': f'{base}.webp'}
    for turn in range(10):  # the admin page may publish something at the same moment
        site = f'{here}/site{turn}'
        run('git', 'fetch', '-q', '--depth=1', 'origin', f'+refs/heads/{target}:refs/remotes/origin/{target}')
        run('git', 'worktree', 'add', '-q', '--detach', site, f'origin/{target}')
        text = open(f'{site}/{LIST}', encoding='utf8').read()
        a = text.index(MARK) + len(MARK)
        campaigns = json.loads(text[a:text.rindex(']') + 1])
        c = next((c for c in campaigns if c['id'] == campaign), None)
        f = next((f for f in (c or {}).get('films', []) if f.get('id') == film), None)
        if f is None: raise ValueError('taken away on the admin page meanwhile')
        f.update({**files, 'ratio': f'{w} / {h}'})
        open(f'{site}/{LIST}', 'w', encoding='utf8').write(text[:a] + json.dumps(campaigns, indent=2, ensure_ascii=False) + ';\n')
        os.makedirs(f'{site}/assets/video', exist_ok=True)
        for key, made in (('src', 'big.mp4'), ('small', 'small.mp4'), ('poster', 'poster.webp')):
            with open(f'{here}/{made}', 'rb') as r, open(f'{site}/{files[key]}', 'wb') as t: t.write(r.read())
        run('python3', 'tools/stamp.py', cwd=site)
        run('git', 'add', '-A', cwd=site)
        run('git', 'commit', '-q', '-m', f'{by}: film of {c["title"]}', cwd=site)
        ok = subprocess.run(['git', 'push', '-q', 'origin', f'HEAD:refs/heads/{target}'], cwd=site).returncode == 0
        run('git', 'worktree', 'remove', '--force', site)
        if ok: print('done', files, w, h, flush=True); return
        time.sleep(random.uniform(1, 6))
    raise ValueError('could not publish: the site kept changing')

run('git', 'config', 'user.name', 'github-actions[bot]')
run('git', 'config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com')
failed = 0
for n, f in enumerate(job['films'][:40]):
    try: make(str(f['campaign']), str(f['film']), float(f.get('start') or 0), n)
    except Exception as e: failed += 1; print('FAILED', n, e, flush=True)  # the others still go on
if failed: sys.exit(f'{failed} film(s) could not be made')
