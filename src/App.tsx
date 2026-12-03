import { useCallback, useEffect, useState } from 'react';
import { CasseSiteGame } from './components/casse-site/CasseSiteGame';

function makeSvgArtwork(title: string, accent: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="${bg}"/><circle cx="265" cy="44" r="34" fill="${accent}" fill-opacity="0.22"/><rect x="24" y="34" width="90" height="10" rx="5" fill="${accent}"/><rect x="24" y="56" width="160" height="8" rx="4" fill="#334155"/><rect x="24" y="74" width="120" height="8" rx="4" fill="#334155"/><text x="24" y="142" fill="#f8fafc" font-family="monospace" font-size="18" font-weight="bold">${title}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const ART_BRICKS = makeSvgArtwork('BRIQUES WEB', '#facc15', '#0f172a');
const ART_AUDIO = makeSvgArtwork('AUDIO 8-BIT', '#38bdf8', '#111827');
const ART_POWER = makeSvgArtwork('POWER-UPS', '#fb923c', '#1a1224');
const ART_BOSS = makeSvgArtwork('MEGA-ADMIN', '#f43f5e', '#171124');

export function App() {
  const [isGameOpen, setIsGameOpen] = useState(false);

  const openGame = useCallback(() => {
    setIsGameOpen(true);
  }, []);

  const closeGame = useCallback(() => {
    setIsGameOpen(false);
  }, []);

  useEffect(() => {
    if (isGameOpen) return;

    let keyBuffer = '';

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable
        ) {
          return;
        }
      }

      if (e.key.length === 1) {
        keyBuffer = (keyBuffer + e.key.toLowerCase()).slice(-5);
        if (keyBuffer === 'break') {
          keyBuffer = '';
          setIsGameOpen(true);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [isGameOpen]);

  if (isGameOpen) {
    return <CasseSiteGame onClose={closeGame} />;
  }

  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="site-header-inner">
          <a className="brand" href="#accueil">
            🍋 Lemons Studio — Nuit de l&apos;Info 2026
          </a>
          <nav aria-label="Principale">
            <ul className="nav-links">
              <li>
                <a href="#mecaniques">Mécaniques</a>
              </li>
              <li>
                <a href="#demo">Démo Jury</a>
              </li>
              <li>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={openGame}
                >
                  🎮 Jouer à Casse-Site
                </button>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <main id="accueil" className="site-main">
        <section className="hero" aria-labelledby="hero-title">
          <div>
            <span className="hero-badge">Défi Capgemini — Casse-Site</span>
            <h1 id="hero-title">
              Casse-Site : Dino Breaker, le casse-briques qui démolit le web.
            </h1>
            <p>
              Un hybride arcade Runner &amp; Brick Breaker où notre dinosaure
              pulvérise pop-ups, cookie banners, paywalls et lignes de code tout
              en esquivant bugs, météorites et le Boss <strong>Méga-Admin</strong>.
            </p>
            <div className="hero-actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={openGame}
              >
                🎮 Lancer le jeu
              </button>
              <a className="btn btn--ghost" href="#mecaniques">
                Voir les mécaniques
              </a>
            </div>
          </div>

          <div className="hero-media-grid">
            <img
              className="showcase-img"
              src={ART_BRICKS}
              alt="Briques Web destructibles"
            />
            <img
              className="showcase-img"
              src={ART_AUDIO}
              alt="Synthétiseur Web Audio 8-bit"
            />
            <img
              className="showcase-img"
              src={ART_POWER}
              alt="Power-ups Triple Tir, Bouclier et Super Laser"
            />
            <img
              className="showcase-img"
              src={ART_BOSS}
              alt="Boss Méga-Admin"
            />
          </div>
        </section>

        <section id="mecaniques" className="cards-section">
          <h2>Mécaniques &amp; Fun immédiat</h2>
          <div className="cards-grid">
            <article className="card">
              <h2>Briques Web &amp; Combos</h2>
              <p>
                Pulvérisez <code>&lt;button&gt;</code>, <code>Cookie Banner</code>,{' '}
                <code>Paywall</code> et <code>node_modules</code> pour monter
                votre multiplicateur jusqu&apos;à x4.
              </p>
            </article>

            <article className="card">
              <h2>Power-Ups Arcade</h2>
              <p>
                Attrapez <strong>⚡ Triple Tir</strong>,{' '}
                <strong>🛡️ Bouclier</strong> et <strong>🔥 Super Laser</strong>{' '}
                perçant lâchés par les briques détruites.
              </p>
            </article>

            <article className="card">
              <h2>Météorites &amp; Esquives</h2>
              <p>
                Sautez par-dessus les erreurs <code>404</code>, baissez-vous
                sous les <code>Spam Bots</code> et esquivez les météorites{' '}
                <code>DDoS</code> dès 300 pts.
              </p>
            </article>

            <article id="demo" className="card">
              <h2>Boss Méga-Admin</h2>
              <p>
                Affrontez le boss final à 800 pts (ou via la touche{' '}
                <code>B</code> en démo jury) : brisez son pare-feu et survivez
                à ses attaques !
              </p>
            </article>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <p className="footer-hint">
            Lemons Team • Nuit de l&apos;Info 2026 • Tapez <code>break</code>{' '}
            ou cliquez pour jouer
          </p>
          <button
            type="button"
            className="danger-trigger"
            onClick={openGame}
          >
            🎮 Ouvrir Casse-Site
          </button>
        </div>
      </footer>
    </div>
  );
}

export default App;
