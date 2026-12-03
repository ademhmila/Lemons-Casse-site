export type DomCategory = 'button' | 'card' | 'img' | 'h2' | 'a';

export interface ScannedDomTarget {
  id: number;
  element: HTMLElement;
  category: DomCategory;
  label: string;
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  color: string;
  destroyed: boolean;
}

export interface DestroyedBreakdown {
  button: number;
  card: number;
  img: number;
  h2: number;
  a: number;
  total: number;
}

interface SavedDomStyle {
  opacity: string;
  visibility: string;
  transition: string;
  transform: string;
  filter: string;
}

const savedStyles = new Map<HTMLElement, SavedDomStyle>();

const CATEGORY_COLORS: Record<DomCategory, string> = {
  button: '#facc15',
  card: '#38bdf8',
  img: '#c084fc',
  h2: '#4ade80',
  a: '#fb923c',
};

function resolveCategory(el: HTMLElement): DomCategory {
  const tag = el.tagName.toLowerCase();
  if (tag === 'button') return 'button';
  if (tag === 'img') return 'img';
  if (tag === 'h2') return 'h2';
  if (tag === 'a') return 'a';
  return 'card';
}

function extractLabel(el: HTMLElement, category: DomCategory): string {
  if (category === 'img') {
    const alt = el.getAttribute('alt')?.trim();
    return alt ? alt.slice(0, 22) : 'Image';
  }

  if (category === 'card') {
    const heading = el.querySelector('h2, h3, h4');
    const headingText = heading?.textContent?.trim().replace(/\s+/g, ' ');
    if (headingText) return headingText.slice(0, 22);
  }

  const ariaLabel = el.getAttribute('aria-label')?.trim();
  if (ariaLabel) return ariaLabel.slice(0, 22);

  const text = el.textContent?.trim().replace(/\s+/g, ' ');
  if (text) return text.slice(0, 22);

  return category.toUpperCase();
}

function isElementVisibleInViewport(
  el: HTMLElement,
  rect: DOMRect,
  viewportW: number,
  viewportH: number,
): boolean {
  if (rect.width < 16 || rect.height < 14) return false;
  if (
    rect.bottom <= 0 ||
    rect.top >= viewportH ||
    rect.right <= 0 ||
    rect.left >= viewportW
  ) {
    return false;
  }

  const style = window.getComputedStyle(el);
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    parseFloat(style.opacity) <= 0.05
  ) {
    return false;
  }

  return true;
}

/**
 * Scanne les éléments visibles du viewport (`button`, `.card`, `img`, `h2`, `a`)
 * en excluant l'overlay du jeu lui-même.
 */
export function scanDomElements(
  excludeSelector = '[data-casse-site-root]',
): ScannedDomTarget[] {
  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;
  const candidates = document.querySelectorAll<HTMLElement>(
    'button, .card, img, h2, a',
  );

  const targets: ScannedDomTarget[] = [];
  const seen = new Set<HTMLElement>();
  let nextId = 1;

  candidates.forEach((el) => {
    if (seen.has(el)) return;
    if (el.closest(excludeSelector) || el.dataset.casseSiteIgnore === 'true') {
      return;
    }

    const rect = el.getBoundingClientRect();
    if (!isElementVisibleInViewport(el, rect, viewportW, viewportH)) {
      return;
    }

    seen.add(el);
    const category = resolveCategory(el);

    if (!savedStyles.has(el)) {
      savedStyles.set(el, {
        opacity: el.style.opacity,
        visibility: el.style.visibility,
        transition: el.style.transition,
        transform: el.style.transform,
        filter: el.style.filter,
      });
    }

    targets.push({
      id: nextId++,
      element: el,
      category,
      label: extractLabel(el, category),
      rect: {
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
      },
      color: CATEGORY_COLORS[category],
      destroyed: false,
    });
  });

  return targets;
}

/**
 * Applique un effet de destruction visuel sur l'élément DOM réel tout en préservant le layout.
 */
export function destroyDomElement(target: ScannedDomTarget): void {
  if (target.destroyed) return;
  target.destroyed = true;

  const { element } = target;
  if (!savedStyles.has(element)) {
    savedStyles.set(element, {
      opacity: element.style.opacity,
      visibility: element.style.visibility,
      transition: element.style.transition,
      transform: element.style.transform,
      filter: element.style.filter,
    });
  }

  element.style.transition =
    'opacity 0.3s ease, transform 0.3s ease, filter 0.3s ease';
  element.style.opacity = '0.1';
  element.style.transform = 'scale(0.95)';
  element.style.filter = 'grayscale(1) blur(1px)';
}

/**
 * Restaure intégralement tous les éléments DOM modifiés par le jeu.
 */
export function restoreDomElements(): void {
  savedStyles.forEach((prev, el) => {
    el.style.opacity = prev.opacity;
    el.style.visibility = prev.visibility;
    el.style.transition = prev.transition;
    el.style.transform = prev.transform;
    el.style.filter = prev.filter;
  });
  savedStyles.clear();
}

export function createEmptyBreakdown(): DestroyedBreakdown {
  return {
    button: 0,
    card: 0,
    img: 0,
    h2: 0,
    a: 0,
    total: 0,
  };
}

export function formatDemolitionSummary(breakdown: DestroyedBreakdown): string {
  const parts: string[] = [];

  const pushPart = (count: number, singular: string, plural: string) => {
    if (count > 0) {
      parts.push(`${count} ${count > 1 ? plural : singular}`);
    }
  };

  pushPart(breakdown.button, 'bouton', 'boutons');
  pushPart(breakdown.card, 'carte', 'cartes');
  pushPart(breakdown.img, 'image', 'images');
  pushPart(breakdown.h2, 'titre', 'titres');
  pushPart(breakdown.a, 'lien', 'liens');

  return parts.length > 0 ? parts.join(', ') : 'Aucun élément DOM détruit';
}
