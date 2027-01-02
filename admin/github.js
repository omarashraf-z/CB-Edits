/**
 * Everything the admin page asks of GitHub, where the site lives. The key goes to api.github.com and nowhere else.
 */
export const REPO = 'omarashraf-z/CB-Edits', BRANCH = 'main', LIST = 'assets/js/campaigns.js';
const API = 'https://api.github.com', MARK = 'export const CAMPAIGNS = ';
const PART = 12 * 1024 * 1024; // films go up in pieces of this size, so a phone can send a big one too

let key = '';
export const useKey = k => { key = k; };

export class Problem extends Error { constructor(message, status) { super(message); this.status = status; } }

async function ask(path, { method = 'GET', body, raw } = {}) {
  let r;
  try {
    r = await fetch(`${API}/repos/${REPO}${path}`, {
      method, cache: 'no-store', body: body && JSON.stringify(body),
      headers: { Authorization: `Bearer ${key}`, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    });
  } catch { throw new Problem('No connection to GitHub. Check your internet and try again.', 0); }
  if (r.ok) return r.status === 204 ? null : raw ? r.text() : r.json();
  const text = (await r.json().catch(() => ({}))).message || '';
  if (r.status === 401) throw new Problem('GitHub does not accept this passkey. It may be mistyped, expired or cancelled.', 401);
  if (r.status === 403 && /rate limit/i.test(text)) throw new Problem('GitHub asks for a short break. Try again in a few minutes.', 429);
  if (r.status === 403 || (r.status === 404 && (method !== 'GET' || path === ''))) throw new Problem('This passkey may look but not change anything. Make a new one with "Contents: Read and write" for this website.', 403);
  throw new Problem(`GitHub said no: ${text || r.status}`, r.status);
}

export const parse = text => { const a = text.indexOf(MARK) + MARK.length; if (a < MARK.length) throw new Problem('The list of campaigns has an unexpected form.'); return JSON.parse(text.slice(a, text.lastIndexOf(']') + 1)); };
export const write = (text, list) => `${text.slice(0, text.indexOf(MARK) + MARK.length)}${JSON.stringify(list, null, 2)};\n`;

const head = async () => (await ask(`/git/ref/heads/${BRANCH}`)).object.sha;
/** The site as it is now: its newest commit, and the list of campaigns in it. */
export async function read() {
  const sha = await head(), text = await ask(`/contents/${LIST}?ref=${sha}`, { raw: true });
  return { sha, text, list: parse(text) };
}
/** Does the key open the door, and may it change things? */
export async function check() {
  await ask('');
  await ask('/git/blobs', { method: 'POST', body: { content: 'key check', encoding: 'utf-8' } }); // belongs to nothing, so nothing changes
}

export const base64 = blob => new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => fail(new Problem('A file could not be read. Is it still on this device?')); r.readAsDataURL(blob); });
export const upload = async blob => (await ask('/git/blobs', { method: 'POST', body: { content: await base64(blob), encoding: 'base64' } })).sha;

/** One new version of the site: `add` = [{path, sha}] or [{path, content}], `drop` = paths to take away. */
export async function commit(parent, message, add, drop = []) {
  const base = (await ask(`/git/commits/${parent}`)).tree.sha;
  let gone = [];
  if (drop.length) { const there = new Set((await ask(`/git/trees/${base}?recursive=1`)).tree.map(t => t.path)); gone = drop.filter(p => there.has(p)); }
  const tree = [...add.map(f => ({ path: f.path, mode: '100644', type: 'blob', ...(f.sha ? { sha: f.sha } : { content: f.content }) })), ...gone.map(path => ({ path, mode: '100644', type: 'blob', sha: null }))];
  const t = await ask('/git/trees', { method: 'POST', body: { base_tree: base, tree } });
  return (await ask('/git/commits', { method: 'POST', body: { message, tree: t.sha, parents: [parent] } })).sha;
}
export const publish = sha => ask(`/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: { sha, force: false } });

/** Send a film up in pieces. `sent` remembers them, so after a lost connection it goes on where it was. */
export async function sendFile(file, sent, progress) {
  const parts = Math.ceil(file.size / PART);
  for (let i = sent.length; i < parts; i++) { progress(i / parts); sent.push(await upload(file.slice(i * PART, (i + 1) * PART))); }
  progress(1);
}
/** Hand the films to the helper in GitHub (.github/workflows/film.yml), together on a branch of their own. films = [{campaign, film, start, sent}] */
export async function startFilms(by, films) {
  const add = films.flatMap(f => f.sent.map((sha, i) => ({ path: `film-job/${f.film}/part-${String(i).padStart(3, '0')}`, sha })));
  add.push({ path: 'film-job/job.json', content: JSON.stringify({ by, target: BRANCH, films: films.map(({ campaign, film, start }) => ({ campaign, film, start })) }) });
  const name = `film/${films[0].campaign}-${Date.now().toString(36)}`, sha = await commit(await head(), `${by}: films for ${[...new Set(films.map(f => f.campaign))].join(', ')}`, add);
  await ask('/git/refs', { method: 'POST', body: { ref: `refs/heads/${name}`, sha } });
  return name;
}
export async function branchExists(name) { try { await ask(`/git/ref/heads/${name}`); return true; } catch (e) { if (e.status === 404) return false; throw e; } }
