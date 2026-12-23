// F2: 200% text size on a 320 px phone (WCAG 1.4.4): no text runs past the viewport on any page.
export default async function ({ check, open, assert }) {
  const pages = ['/', '/services/sprint/', '/services/chief-ai-officer/', '/services/due-diligence/', '/security/', '/about/', '/call/', '/privacy/', '/404.html'];
  await check('F2 320 px wide at 200% text: no text box ends past the right edge', async () => {
    const bad = [];
    for (const p of pages) {
      const { page, context } = await open(p, { viewport: { width: 320, height: 700 }, reducedMotion: 'reduce' });
      await page.addStyleTag({ content: 'html{font-size:200%}' }); await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
        while ((n = w.nextNode())) {
          if (!n.textContent.trim()) continue; const el = n.parentElement; if (!el || el.closest('script,style,[hidden],[aria-hidden="true"],.vh')) continue;
          const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const q of rg.getClientRects()) if (q.width > 0 && q.right > innerWidth + 0.5) out.push(`"${n.textContent.trim().slice(0, 28)}" ends at ${Math.round(q.right)}`);
        }
        return out.slice(0, 3);
      });
      await context.close(); if (r.length) bad.push(`${p}: ${r.join('; ')}`);
    }
    assert(!bad.length, bad.slice(0, 5).join(' | '));
  });
}
