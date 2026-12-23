import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { SHOP } from "@/lib/shop";

export const metadata: Metadata = {
  title: `${SHOP.name} — ${SHOP.tagline} | Saree, Lehenga, Burkha, Azamgarh`,
  description:
    "Adarsh Saree Ghar, Atraith Bazar, Azamgarh — ladies ke liye saree, wedding saree, lehenga, burkha aur ladies wear. Fixed Rate, Sabse Kam Daam. Ghar baithe order karo, UPI ya Cash on Delivery.",
  keywords: [
    "Adarsh Saree Ghar",
    "saree shop Azamgarh",
    "Atraith Bazar saree",
    "wedding saree",
    "lehenga",
    "burkha",
    "fixed rate saree",
  ],
  openGraph: {
    title: `${SHOP.name} — ${SHOP.tagline}`,
    description:
      "Saree, wedding saree, lehenga, burkha aur ladies wear — fixed rate, sabse kam daam. Atraith Bazar, Azamgarh 276142.",
    type: "website",
    locale: "hi_IN",
    siteName: SHOP.name,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="hi">
      <body>
        <header className="site-header">
          <Link href="/" className="brand">
            <span className="brand-mark">ASG</span>
            <span>
              <strong>{SHOP.name}</strong>
              <small>{SHOP.tagline}</small>
            </span>
          </Link>
          <nav className="site-nav">
            <Link href="/">Dukaan</Link>
            <Link href="/track">Order Check Karo</Link>
            <a href={`tel:+91${SHOP.mobile}`}>Call Karo</a>
          </nav>
        </header>

        <main>{children}</main>

        <footer className="site-footer">
          <div>
            <strong>{SHOP.name}</strong>
            <p>
              {SHOP.address}
              <br />
              Owner: {SHOP.owner}
            </p>
          </div>
          <div className="footer-actions">
            <a className="btn btn-light" href={`tel:+91${SHOP.mobile}`}>
              📞 {SHOP.mobile}
            </a>
            <a
              className="btn btn-whatsapp"
              href={`https://wa.me/91${SHOP.mobile}?text=${encodeURIComponent(
                "Namaste, mujhe Adarsh Saree Ghar ke products ke baare me jaanna hai."
              )}`}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp Karo
            </a>
            <a
              className="btn btn-light"
              href={SHOP.mapsUrl}
              target="_blank"
              rel="noreferrer"
            >
              📍 Dukaan ka Rasta
            </a>
          </div>
          <p className="footer-note">
            Fixed Rate, Sabse Kam Daam — humara maksad munafa nahi, aapka
            bharosa hai. Ek baar aao, baar-baar aao. 🙏
          </p>
        </footer>

        <a
          className="whatsapp-float"
          href={`https://wa.me/91${SHOP.mobile}`}
          target="_blank"
          rel="noreferrer"
          aria-label="WhatsApp par baat karo"
        >
          WhatsApp
        </a>
      </body>
    </html>
  );
}
