// Who made this and which version it is, in one place. The page, the cards, the 3D files and the server (backend/about.py) all read it here;
// tests/test_release.py keeps package.json and pyproject.toml equal to it.
export const about = {
  name: 'Creature Forge',
  version: '2.4.0',
  author: 'Amine-LG',
  author_url: 'https://github.com/Amine-LG',
  repo: 'https://github.com/Amine-LG/jev-creature-forge',
};
const bare = url => url.replace(/^https?:\/\//, '').replace(/\/$/, '');
// The address on cards and pictures. A site of its own sets FORGE_ADDRESS, and the server writes it into the page.
export const address = () => (globalThis.document?.querySelector?.('meta[name="forge-address"]')?.content || '').trim() || bare(about.repo);
export const repo = bare(about.repo), by = `${about.name} by ${about.author}`;
