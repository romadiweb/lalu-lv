import Link from "next/link";
import { LaLuMark } from "@/components/brand/lalu-mark";
import { footerGroups } from "@/lib/site-map";

export function SiteFooter() {
  return (
    <div className="footer-stage">
      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-links">
            {footerGroups.map((group) => (
              <div key={group.title}>
                <h2>{group.title}</h2>
                {group.links.map((link) => (
                  <a href={link.href} key={link.label}>
                    {link.label}
                  </a>
                ))}
                {group.title === "LaLu" ? (
                  <a className="footer-policy-link" href="/sikdatnu-politika/">
                    Privātuma un sīkdatņu politika
                  </a>
                ) : null}
              </div>
            ))}
          </div>

          <div className="footer-contact">
            <h2>Kontakti</h2>
            <p>Laila Luzere</p>
            <p>Cepļa iela 4 - 9, Aizpute, Dienvidkurzemes novads, LV-3456</p>
            <a href="mailto:laila@lalu.lv">laila@lalu.lv</a>
            <a href="tel:+37126878579">+371 26878579</a>
          </div>
        </div>

        <div className="footer-bottom">
          <Link className="brand" href="/" aria-label="LaLu sākums">
            <LaLuMark />
            <span>LaLu</span>
          </Link>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "10px",
              textAlign: "center",
            }}
          >
            <p style={{ fontWeight: 400, margin: 0 }}>
              © LaLu. Radošā darbnīca ar neatkārtojamu rokrakstu.
            </p>
            <a
              href="https://romadi.lv"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="ROMADI"
              style={{ display: "inline-block" }}
            >
              <img
                src="/romadifootersignatureFINAL.svg"
                alt="ROMADI"
                style={{
                  display: "block",
                  width: "132px",
                  maxWidth: "100%",
                  height: "auto",
                }}
              />
            </a>
          </div>
          <div className="footer-socials" aria-label="Sociālie kanāli">
            <a href="https://www.facebook.com/laludarbnica" aria-label="LaLu Facebook" target="_blank" rel="noopener noreferrer">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 21v-8h3l.5-4H14V7c0-1 .3-2 2-2h2V1.5A25 25 0 0 0 15 1c-3 0-5 2-5 5v3H7v4h3v8z" /></svg>
            </a>
            <a href="https://www.instagram.com/darbnicalalu/" aria-label="LaLu Instagram" target="_blank" rel="noopener noreferrer">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
