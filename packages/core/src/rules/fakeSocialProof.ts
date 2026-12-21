import type { HeuristicRule, RuleContext, RuleDetectionMatch } from '../types.js';
import {
  getCleanText,
  getComputedStyleSafe,
  isElementVisible,
  isNeutralizedElement,
  roundTo,
} from '../utils/dom.js';

const LIVE_ACTIVITY_COUNT_RE =
  /(\d{1,4})\s*\+?\s*(?:людей|людини|людина|осіб|особи|користувач[а-яіїєґ]*|покупц[а-яіїєґ]*|клієнт[а-яіїєґ]*|перегляда[а-яіїєґ]*|дивляться|дивиться|замовля[а-яіїєґ]*|оформлю[а-яіїєґ]*|оформля[а-яіїєґ]*|купили|придбали|додали|people|users|viewers|shoppers|customers|buyers|visitors)(?![a-zA-Zа-яА-ЯіІїЇєЄґҐ])/i;

const LIVE_ACTIVITY_VERB_RE =
  /(переглядають|переглядає|зараз\s+дивляться|дивляться\s+цей|оформлюють\s+замовлення|щойно\s+купи[а-яіїєґ]*|щойно\s+придба[а-яіїєґ]*|щойно\s+замови[а-яіїєґ]*|додали\s+в\s+кошик|купили\s+за\s+останн|замовили\s+сьогодні|just\s+bought|just\s+purchased|just\s+ordered|recently\s+bought|sold\s+in\s+the\s+last|viewing\s+(?:this\s+)?right\s+now|looking\s+at\s+this|in\s+other\s+people'?s?\s+carts?|people\s+have\s+this\s+in\s+their\s+cart)/i;

const RECENT_ACTIVITY_TOAST_RE =
  /(?:купи[а-яіїєґ]*|придба[а-яіїєґ]*|замови[а-яіїєґ]*|оформ[а-яіїєґ]*|підпис[а-яіїєґ]*|bought|purchased|ordered|signed\s+up|booked).{0,60}?\d+\s*(?:сек|с\.|хв|год|sec|min|hour|hr)[a-zа-яіїєґ]*\s*(?:тому|ago)/i;

const REVIEW_EXCLUDE_RE =
  /(на\s+основі\s+\d+\s+відгук|\d+\s+відгук[а-яіїєґ]*|\d+\s+reviews?|середній\s+рейтинг|average\s+rating)/i;

interface ActivityObservationState {
  lastText: string;
  mutationsObserved: number;
}

function getPositioning(el: HTMLElement, win: Window): string {
  const inline = el.style?.position?.trim().toLowerCase();
  if (inline) return inline;
  return getComputedStyleSafe(el, win)?.position?.trim().toLowerCase() || 'static';
}

function isFloating(positioning: string): boolean {
  return positioning === 'fixed' || positioning === 'sticky' || positioning === 'absolute';
}

function hasLiveRegionSemantics(el: Element): string {
  const ariaLive = el.getAttribute('aria-live')?.toLowerCase();
  if (ariaLive === 'polite' || ariaLive === 'assertive') return ariaLive;
  const role = el.getAttribute('role')?.toLowerCase();
  if (role === 'status' || role === 'alert' || role === 'log') return role;
  return 'none';
}

function extractClaimedCount(text: string): number | null {
  const match = LIVE_ACTIVITY_COUNT_RE.exec(text);
  if (match) {
    const val = Number.parseInt(match[1]!, 10);
    if (Number.isFinite(val) && val > 0) return val;
  }
  const anyCount = /\b(\d{1,4})\b\s*(?:разів|раз|покупок|замовлень|orders?|purchases?)\b/i.exec(text);
  if (anyCount) {
    const val = Number.parseInt(anyCount[1]!, 10);
    if (Number.isFinite(val) && val > 0) return val;
  }
  return null;
}

function isActivityText(text: string): boolean {
  if (!text || text.length < 10 || text.length > 220) return false;
  if (REVIEW_EXCLUDE_RE.test(text) && !LIVE_ACTIVITY_VERB_RE.test(text)) return false;

  const hasVerb = LIVE_ACTIVITY_VERB_RE.test(text);
  const hasCount = LIVE_ACTIVITY_COUNT_RE.test(text);
  const hasRecentToast = RECENT_ACTIVITY_TOAST_RE.test(text);

  if (hasRecentToast) return true;
  if (hasVerb && hasCount) return true;
  if (hasVerb && /(щойно|зараз|just|right\s+now|last\s+\d+|останн)/i.test(text)) return true;
  if (hasCount && /(зараз|перегляда|дивляться|оформлю|купили|viewing|watching|bought|ordered)/i.test(text)) {
    return true;
  }
  return false;
}

function buildSocialProofMatch(
  el: HTMLElement,
  win: Window,
  obsState?: ActivityObservationState
): RuleDetectionMatch {
  const text = getCleanText(el);
  const positioning = getPositioning(el, win);
  const floating = isFloating(positioning);
  const liveRegion = hasLiveRegionSemantics(el);
  const claimedCount = extractClaimedCount(text);
  const mutationsObserved = obsState?.mutationsObserved ?? 0;
  const confirmedByObserver = mutationsObserved >= 1;

  let confidence = 0.68;
  if (floating) confidence += 0.14;
  if (liveRegion !== 'none') confidence += 0.08;
  if (claimedCount !== null) confidence += 0.05;
  if (confirmedByObserver) confidence = Math.max(confidence, 0.94);
  confidence = roundTo(Math.min(0.98, confidence), 2);

  const summaryUk = confirmedByObserver
    ? `Динамічне сповіщення про активність (підтверджено ${mutationsObserved} ротац. через MutationObserver).`
    : floating
      ? `Плаваюче сповіщення (${positioning}) із непідтвердженою активністю інших покупців.`
      : `Лічильник активності покупців без підтвердженого джерела даних.`;

  return {
    element: el,
    confidence,
    severity: confirmedByObserver || floating ? 'medium' : 'low',
    summaryUk,
    confirmedByObserver,
    telemetry: [
      {
        key: 'positioning',
        labelUk: 'Тип позиціонування',
        value: positioning,
        severityHint: floating ? 'medium' : 'low',
      },
      {
        key: 'ariaLive',
        labelUk: 'Live-регіон / роль',
        value: liveRegion,
      },
      {
        key: 'claimedCount',
        labelUk: 'Заявлена кількість',
        value: claimedCount ?? '—',
      },
      {
        key: 'mutationsObserved',
        labelUk: 'Зафіксовані ротації',
        value: mutationsObserved,
        severityHint: mutationsObserved > 0 ? 'high' : 'low',
      },
      {
        key: 'confirmedByObserver',
        labelUk: 'Підтверджено observer',
        value: confirmedByObserver,
      },
    ],
  };
}

function findSocialProofCandidates(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>('*')).filter((el) => {
    const tag = el.tagName.toUpperCase();
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'BUTTON' || tag === 'INPUT' || tag === 'OPTION') {
      return false;
    }
    return isActivityText(getCleanText(el));
  });
}

function pickOptimalContainers(candidates: HTMLElement[], win: Window): HTMLElement[] {
  // Prefer the outer toast container if it is explicitly floating/aria-live; otherwise pick the tightest element.
  const selected = new Set<HTMLElement>();
  for (const el of candidates) {
    const hasChildCandidate = candidates.some((other) => other !== el && el.contains(other));
    if (!hasChildCandidate) {
      selected.add(el);
    }
  }

  const promoted = new Set<HTMLElement>();
  for (const leaf of selected) {
    let chosen = leaf;
    let parent = leaf.parentElement;
    let hops = 0;
    while (parent && hops < 2) {
      const pText = getCleanText(parent);
      if (pText.length <= 220 && candidates.includes(parent)) {
        if (isFloating(getPositioning(parent, win)) || hasLiveRegionSemantics(parent) !== 'none') {
          chosen = parent;
        }
      }
      parent = parent.parentElement;
      hops += 1;
    }
    promoted.add(chosen);
  }

  const result = Array.from(promoted);
  return result.filter(
    (item) => !result.some((other) => other !== item && other.contains(item))
  );
}

export const fakeSocialProofRule: HeuristicRule = {
  id: 'rule-fake-social-proof',
  type: 'fake-social-proof',
  defaultSeverity: 'medium',

  detect(ctx: RuleContext): RuleDetectionMatch[] {
    // Keep neutralized elements in the hierarchy pass (and treat display:none neutralized toasts as present)
    // so parent cards are never falsely promoted as social-proof matches while neutralized.
    const raw = findSocialProofCandidates(ctx.root).filter(
      (el) => !ctx.isIgnored(el) && (isNeutralizedElement(el) || isElementVisible(el, ctx.win))
    );
    const picked = pickOptimalContainers(raw, ctx.win);
    return picked
      .filter((el) => !isNeutralizedElement(el))
      .map((el) => buildSocialProofMatch(el, ctx.win));
  },

  observe(ctx: RuleContext, onUpdate: (matches: RuleDetectionMatch[]) => void): () => void {
    const win = ctx.win;
    const ObserverCtor = (win as unknown as { MutationObserver?: typeof MutationObserver }).MutationObserver ?? MutationObserver;
    const states = new WeakMap<HTMLElement, ActivityObservationState>();

    const initial = pickOptimalContainers(
      findSocialProofCandidates(ctx.root).filter((el) => !ctx.isIgnored(el)),
      win
    );
    for (const el of initial) {
      states.set(el, {
        lastText: getCleanText(el),
        mutationsObserved: 0,
      });
    }

    const observer = new ObserverCtor((mutations) => {
      const touched = new Set<HTMLElement>();
      for (const mutation of mutations) {
        const raw = mutation.target;
        const target = raw.nodeType === 1 ? (raw as HTMLElement) : raw.parentElement;
        if (!target || ctx.isIgnored(target)) continue;

        let cursor: HTMLElement | null = target;
        let hops = 0;
        while (cursor && hops < 3) {
          if (ctx.isIgnored(cursor)) break;
          if (isActivityText(getCleanText(cursor))) {
            touched.add(cursor);
            if (isFloating(getPositioning(cursor, win)) || hasLiveRegionSemantics(cursor) !== 'none') {
              break;
            }
          }
          if (cursor === ctx.root) break;
          cursor = cursor.parentElement;
          hops += 1;
        }
      }

      if (touched.size === 0) return;
      const picked = pickOptimalContainers(Array.from(touched), win);
      const updates: RuleDetectionMatch[] = [];

      for (const el of picked) {
        if (isNeutralizedElement(el) || !isElementVisible(el, win)) continue;
        const currentText = getCleanText(el);
        const prev = states.get(el);
        if (!prev) {
          states.set(el, {
            lastText: currentText,
            mutationsObserved: 0,
          });
          continue;
        }

        if (currentText === prev.lastText) continue;
        prev.lastText = currentText;
        prev.mutationsObserved += 1;
        updates.push(buildSocialProofMatch(el, win, prev));
      }

      if (updates.length > 0) {
        onUpdate(updates);
      }
    });

    observer.observe(ctx.root, {
      subtree: true,
      childList: true,
      characterData: true,
    });

    return (): void => {
      observer.disconnect();
    };
  },
};
