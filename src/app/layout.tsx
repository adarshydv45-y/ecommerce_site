import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { SHOP } from "@/lib/shop";

export const metadata: Metadata = {
  title: `${SHOP.name} — ${SHOP.tagline} | Saree, Lehenga, Burkha, Azamgarh`,
  description:
    "Adarsh Saree Ghar, Atraith Bazar, Azamgarh — sarees, wedding sarees, lehengas, burkhas and ladies wear for women. Fixed Rate, Lowest Price. Order from home with UPI or Cash on Delivery.",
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
      "Sarees, wedding sarees, lehengas, burkhas and ladies wear — fixed rate, lowest price. Atraith Bazar, Azamgarh 276142.",
    type: "website",
    locale: "en_IN",
    siteName: SHOP.name,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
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
            <Link href="/">Shop</Link>
            <Link href="/track">Track Order</Link>
            <a href={`tel:+91${SHOP.mobile}`}>Call Us</a>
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
                "Hello, I would like to know about products at Adarsh Saree Ghar."
              )}`}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp Us
            </a>
            <a
              className="btn btn-light"
              href={SHOP.mapsUrl}
              target="_blank"
              rel="noreferrer"
            >
              📍 Get Directions
            </a>
          </div>
          <p className="footer-note">
            Fixed Rate, Lowest Price — our goal is your trust, not profit. Visit once, and you will keep coming back. 🙏
          </p>
        </footer>

        <a
          className="whatsapp-float"
          href={`https://wa.me/91${SHOP.mobile}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat on WhatsApp"
        >
          WhatsApp
        </a>
      </body>
    </html>
  );
}
