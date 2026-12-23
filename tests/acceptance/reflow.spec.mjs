// F1: narrow phones and 400% zoom (WCAG 1.4.10 Reflow): no text is cut off and the right gutter holds.
export default async function ({ check, open, assert }) {
  const pages = ['/', '/services/sprint/', '/services/chief-ai-officer/', '/services/due-diligence/', '/security/', '/about/', '/call/', '/privacy/', '/404.html'];
  for (const width of [320, 360, 375]) await check(`F1 ${width} px wide: every text box ends at least 16 px from the right edge`, async () => {
    const bad = [];
    for (const p of pages) {
      const { page, context } = await open(p, { viewport: { width, height: 800 }, reducedMotion: 'reduce' }); await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
        while ((n = w.nextNode())) {
          if (!n.textContent.trim()) continue; const el = n.parentElement; if (!el || el.closest('script,style,[hidden],[aria-hidden="true"]')) continue;
          const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || el.closest('dialog:not([open])')) continue;
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const q of rg.getClientRects()) if (q.width > 0 && q.right > innerWidth - 16) out.push(`${n.textContent.trim().slice(0, 24)} ends at ${Math.round(q.right)}`);
        }
        return out.slice(0, 3);
      });
      await context.close(); if (r.length) bad.push(`${p}: ${r.join('; ')}`);
    }
    assert(!bad.length, bad.slice(0, 4).join(' | '));
  });
}
