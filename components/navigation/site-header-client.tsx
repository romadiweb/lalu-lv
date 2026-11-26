"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LaLuMark } from "@/components/brand/lalu-mark";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { useCart } from "@/components/cart/cart-provider";
import { CartToggle } from "@/components/cart/cart-toggle";
import { RollingLabel } from "@/components/navigation/rolling-label";
import { navItems, storeCategories } from "@/lib/site-map";

export function SiteHeaderClient({ notices }: { notices: string[] }) {
  const pathname = usePathname();
  const current = (href: string) => {
    const section = href.replace(/\/$/, "");
    return pathname === section || pathname.startsWith(section + "/") ? "location" : undefined;
  };
  const { closeCart } = useCart();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [activeMobilePanel, setActiveMobilePanel] = useState<"store" | null>(null);
  const [isLogoPopping, setIsLogoPopping] = useState(false);

  const closeMobileMenu = () => {
    setIsMobileOpen(false);
    setActiveMobilePanel(null);
  };

  const openStorePanel = () => {
    setActiveMobilePanel("store");
    setIsLogoPopping(false);
  };

  const closeStorePanel = () => {
    setActiveMobilePanel(null);
    setIsLogoPopping(true);
    window.setTimeout(() => setIsLogoPopping(false), 420);
  };

  useEffect(() => {
    document.body.style.overflow = isMobileOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <header className="site-header">
      {notices.length > 0 && (
        <div className="site-notices" aria-label="Paziņojumi">
          {notices.map((notice, index) => <p key={index}>{notice}</p>)}
        </div>
      )}
      <div
        className={`nav-shell${isMobileOpen ? " mobile-open" : ""}${activeMobilePanel ? " mobile-submenu-open" : ""}${isLogoPopping ? " logo-pop" : ""}`}
      >
        {activeMobilePanel ? (
          <button className="mobile-back-button" type="button" onClick={closeStorePanel}>
            <svg viewBox="0 0 14 14" aria-hidden="true">
              <path d="M9 3 5 7l4 4" />
            </svg>
            Atpakaļ 
          </button>
        ) : (
          <Link className="brand" href="/" aria-label="LaLu sākums" onClick={closeMobileMenu}>
            <LaLuMark />
            <span>LaLu</span>
          </Link>
        )}

        <nav className="desktop-nav" aria-label="Galvenā navigācija">
          <div className="nav-item nav-item-store">
            <a className="nav-link" href="/veikals/" aria-current={current("/veikals/")}>
              <RollingLabel>Veikals</RollingLabel>
            </a>

            <div className="mega-menu" aria-label="Veikala kategorijas">
              <div className="mega-content">
                <div className="mega-list">
                  <p className="mega-kicker">Veikala kategorijas</p>
                  <div className="category-grid">
                    {storeCategories.map((category) => (
                      <a className="category-link" href={category.href} key={category.name}>
                        <span className={`category-image-frame category-image-frame-${category.tone}`}>
                          <Image
                            src={category.image.src}
                            alt={category.image.alt}
                            width={320}
                            height={320}
                            sizes="44px"
                            loading="eager"
                            decoding="async"
                          />
                        </span>
                        <span>
                          <span className="category-title">
                            {category.name}
                            {category.children?.length ? (
                              <svg className="chevron" viewBox="0 0 14 14" aria-hidden="true">
                                <path d="m5 3 4 4-4 4" />
                              </svg>
                            ) : null}
                          </span>
                          <span className="category-description">{category.description}</span>
                          {category.children?.length ? (
                            <span className="category-children">
                              {category.children.map((child) => (
                                <span key={child.name}>{child.name}</span>
                              ))}
                            </span>
                          ) : null}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>

                <a className="mega-feature delivery-feature" href="/piegade/">
                  <span className="delivery-logo-tray" aria-hidden="true">
                    <Image
                      src="/images/third-party-logos/Omniva_lockup_horizontal_orange.svg"
                      alt=""
                      width={84}
                      height={28}
                      sizes="84px"
                    />
                    <Image
                      src="/images/third-party-logos/DPD_logo_(2015).svg"
                      alt=""
                      width={52}
                      height={28}
                      sizes="52px"
                    />
                    <Image
                      src="/images/third-party-logos/Latvijas_Pasts_(2025).svg"
                      alt=""
                      width={64}
                      height={28}
                      sizes="64px"
                    />
                  </span>
                  <span className="feature-label">Piegāde</span>
                  <strong>Saņem pasūtījumu sev ērtākajā veidā.</strong>
                </a>
              </div>

              <div className="mega-actions">
                <a href="/veikals/">Apskatīt veikalu</a>
                <a href="/kontakti/">Jautāt par pasūtījumu</a>
              </div>
            </div>
          </div>

          {navItems.slice(1).map((item) => (
            <a className="nav-link" href={item.href} key={item.label} aria-current={current(item.href)}>
              <RollingLabel>{item.label}</RollingLabel>
            </a>
          ))}
          <a className="nav-link" href="/kontakti/" aria-current={current("/kontakti/")}>
            <RollingLabel>Kontakti</RollingLabel>
          </a>
        </nav>

        <div className="nav-actions">
          <CartToggle className="icon-button" />
          <a className="primary-cta" href="/pieteikties/">
            Pieteikties ekskursijai
          </a>
        </div>

        <div className="mobile-header-actions">
          <CartToggle className="mobile-bag-link" onOpen={closeMobileMenu} />
          <button
            className="mobile-menu-toggle"
            type="button"
            aria-label={isMobileOpen ? "Aizvērt izvēlni" : "Atvērt izvēlni"}
            aria-expanded={isMobileOpen}
            aria-controls="mobile-navigation"
            onClick={() => {
              closeCart();
              setIsMobileOpen((open) => {
                if (open) {
                  setActiveMobilePanel(null);
                }
                return !open;
              });
            }}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        </div>

        <div
          className="mobile-menu-panel"
          id="mobile-navigation"
          aria-hidden={!isMobileOpen}
        >
          <div className="mobile-menu-stage">
            <div className="mobile-menu-root" aria-hidden={activeMobilePanel !== null} inert={activeMobilePanel !== null}>
              <nav className="mobile-menu-links" aria-label="Mobilā navigācija">
                {navItems.map((item) =>
                  item.label === "Veikals" ? (
                    <button type="button" key={item.label} onClick={openStorePanel} aria-current={current(item.href)}>
                      <span>{item.label}</span>
                      <svg viewBox="0 0 14 14" aria-hidden="true">
                        <path d="m5 3 4 4-4 4" />
                      </svg>
                    </button>
                  ) : (
                    <a href={item.href} key={item.label} onClick={closeMobileMenu} aria-current={current(item.href)}>
                      <span>{item.label}</span>
                    </a>
                  ),
                )}
                <a href="/kontakti/" onClick={closeMobileMenu} aria-current={current("/kontakti/")}>
                  <span>Kontakti</span>
                </a>
              </nav>

              <div className="mobile-menu-actions">
                <a href="/pieteikties/" onClick={closeMobileMenu}>
                  Pieteikties ekskursijai
                </a>
                <a href="/veikals/" onClick={closeMobileMenu}>
                  Veikals
                  <span aria-hidden="true">→</span>
                </a>
              </div>
            </div>

            <div className="mobile-submenu-panel" aria-hidden={activeMobilePanel !== "store"} inert={activeMobilePanel !== "store"}>
              <nav className="mobile-category-list" aria-label="Veikala kategorijas">
                <a className="mobile-shop-all" href="/veikals/" onClick={closeMobileMenu}>
                  <span>Apskatīt visu veikalu</span>
                  <svg viewBox="0 0 14 14" aria-hidden="true">
                    <path d="m5 3 4 4-4 4" />
                  </svg>
                </a>
                <p className="mobile-menu-kicker">Veikala kategorijas</p>
                {storeCategories.map((category) => (
                  <a href={category.href} key={category.name} onClick={closeMobileMenu}>
                    <span className={`category-image-frame category-image-frame-${category.tone}`}>
                      <Image
                        src={category.image.src}
                        alt={category.image.alt}
                        width={320}
                        height={320}
                        sizes="44px"
                        loading="eager"
                        decoding="async"
                      />
                    </span>
                    <span>{category.name}</span>
                  </a>
                ))}
                <a className="mobile-delivery-card" href="/piegade/" onClick={closeMobileMenu}>
                  <span className="mobile-delivery-copy">
                    <span>Piegāde</span>
                    <strong>Izvēlies sev ērtāko saņemšanas veidu</strong>
                  </span>
                  <span className="mobile-delivery-logos" aria-hidden="true">
                    <Image
                      src="/images/third-party-logos/Omniva_lockup_horizontal_orange.svg"
                      alt=""
                      width={84}
                      height={28}
                      sizes="64px"
                    />
                    <Image
                      src="/images/third-party-logos/DPD_logo_(2015).svg"
                      alt=""
                      width={52}
                      height={28}
                      sizes="38px"
                    />
                    <Image
                      src="/images/third-party-logos/Latvijas_Pasts_(2025).svg"
                      alt=""
                      width={64}
                      height={28}
                      sizes="46px"
                    />
                  </span>
                </a>
              </nav>
            </div>
          </div>
        </div>
      </div>
      <CartDrawer />
    </header>
  );
}
