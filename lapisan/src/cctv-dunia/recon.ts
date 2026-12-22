/**
 * Panel RECON OSIRIS di ruang sempit (panel samping di komputer, laci di HP). Kotak isian dan hasilnya diletakkan gaya.css di
 * atas daftar alat; berkas ini membawa gulungannya kembali ke sana tiap kali satu alat dipilih atau pemeriksaan dimulai.
 */
const PANEL = 'main .gap-2\\.5:has(> .gap-1 > .grid-cols-2)';
const ALAT = `${PANEL} > .gap-1 .grid button`, ISIAN = `${PANEL} > .gap-1\\.5.flex-col`;

export function pasangRecon(): () => void {
  const lembut = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const keAtas = (dari: Element) => dari.closest('.overflow-y-auto')?.scrollTo({ top: 0, behavior: lembut });
  const klik = (e: MouseEvent) => {
    const el = (e.target as Element | null)?.closest?.('button'), alat = el?.matches(ALAT);
    if (!el || !(alat || el.closest(ISIAN))) return;
    keAtas(el);
    // Dengan papan tik sungguhan, langsung siap diketik. Di HP papan tik layar tidak dipanggil tanpa diminta.
    if (alat && window.matchMedia('(hover: hover)').matches) requestAnimationFrame(() => el.closest(PANEL)?.querySelector<HTMLInputElement>(':scope > :not(.gap-1) input')?.focus({ preventScroll: true }));
  };
  const tekan = (e: KeyboardEvent) => { const el = e.target as Element | null; if (e.key === 'Enter' && el?.closest?.(ISIAN)) keAtas(el); };
  document.addEventListener('click', klik); document.addEventListener('keydown', tekan);
  return () => { document.removeEventListener('click', klik); document.removeEventListener('keydown', tekan); };
}
