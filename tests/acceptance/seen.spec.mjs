// H4b: under reduced motion a figure counts as seen once its number is on screen, even if most of the figure is not.
export default async function ({ check, open, assert }) {
  await check('H4b reduced motion 390x844: a figure whose number is fully on screen is marked seen', async () => {
    const { page, context } = await open('/', { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const out = [];
    for (const id of ['w1', 'w2', 'w3']) {
      // put the number's bottom edge 4 px above the viewport bottom, so the number shows and the rest of the figure is below
      const ok = await page.evaluate((id) => { const f = document.querySelector(`[data-fig="${id}"], #${id}`) || [...document.querySelectorAll('[data-fig]')].find((e) => e.dataset.fig === id); const r = f && f.querySelector('.roll'); if (!r) return false; const b = r.getBoundingClientRect(); scrollBy(0, b.bottom + 4 - innerHeight); return true; }, id);
      if (!ok) { out.push(`${id}: no .roll`); continue; }
      await page.waitForTimeout(400);
      const st = await page.evaluate((id) => { const f = [...document.querySelectorAll('[data-fig]')].find((e) => e.dataset.fig === id || e.id === id); const r = f.querySelector('.roll').getBoundingClientRect(); const fr = f.getBoundingClientRect(); return { rollIn: r.top >= 0 && r.bottom <= innerHeight, frac: Math.max(0, Math.min(fr.bottom, innerHeight) - Math.max(fr.top, 0)) / fr.height, seen: localStorage.getItem('tm.seen.' + id) }; }, id);
      if (st.rollIn && st.seen !== '1') out.push(`${id}: number on screen, ${Math.round(st.frac * 100)}% of the figure in view, not marked`);
    }
    await context.close();
    assert(!out.length, out.join(' | '));
  });
}
