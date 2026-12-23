# Adarsh Saree Ghar — Online Dukaan

**Fixed Rate, Sabse Kam Daam** 🙏

Ye **Adarsh Saree Ghar** (Atraith Bazar, Azamgarh, Uttar Pradesh 276142 — Owner: Mr. Parmod Yadav)
ki poori online dukaan hai. Ladies ke liye saree, wedding saree, lehenga, burkha aur ladies wear.

Isme do hisse hain:

| Kiske liye | Link | Kya hota hai |
|---|---|---|
| **Customer** | `https://aapki-website.vercel.app/` | Collection dekho, search karo, cart me daalo, order karo, UPI/COD payment, order check karo |
| **Owner (sirf aap)** | `https://aapki-website.vercel.app/admin` | Login karke product photo upload, MRP/fixed price/stock update, orders, courier tracking |

Customer ko dashboard kabhi nahi dikhta. `/admin` par sirf owner email + password se login hota hai,
aur server har baar check karta hai ki login wala email hi owner hai.

---

## Free me internet par kaise laayein (ek baar ka setup, ~20 minute)

Teen free account chahiye: **Supabase** (database + photo storage + login), **GitHub** (code),
**Vercel** (website hosting). `.com` domain paid hota hai, lekin Vercel ka
`adarsh-saree-ghar.vercel.app` jaisa subdomain **bilkul free** hai aur usme HTTPS (taala 🔒) bhi
free milta hai. Baad me chaaho to apna `.com` domain kharid kar isi website se jod sakte ho.

### Step 1 — Supabase (database) banao
1. https://supabase.com par free account banao → **New project** (naam: `adarsh-saree-ghar`,
   region: Mumbai/Singapore jo mile, ek majboot database password rakho aur kahin likh lo).
2. Project khulne par left menu me **SQL Editor** → **New query** →
   is project ki `supabase/schema.sql` file ka poora code paste karke **Run** dabao.
   Isse products/orders/settings ki table aur `product-images` photo bucket ban jayega.
3. Left menu **Storage** me check karo ki `product-images` bucket hai aur **Public** hai.
   Na ho to **New bucket** → naam `product-images` → **Public bucket ON** → Create.
4. Left menu **Authentication → Users → Add user** → apna **owner email** aur ek majboot
   **password** daalo, **Auto Confirm User ON** rakho. Yahi email/password dashboard login hai.
5. Left menu **Settings → API** se ye teen cheezein note karo:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` ⚠️ Ye **secret** hai.
     Ise kabhi GitHub par mat daalo, kisi ko mat bhejo. Sirf Vercel me lagegi.

### Step 2 — Code GitHub par daalo
1. https://github.com par apne account (`adarshydv45-y`) me **New repository** banao,
   naam `adarsh-saree-ghar` rakho (Public ya Private, dono chalega).
2. Is project folder se code push karo:
   ```bash
   git remote add origin https://github.com/adarshydv45-y/adarsh-saree-ghar.git
   git branch -M main
   git push -u origin main
   ```
   (`.env` file gitignore me hai, isliye secret keys GitHub par nahi jayengi.)

### Step 3 — Vercel par deploy karo
1. https://vercel.com par **Continue with GitHub** se login karo.
2. **Add New → Project** → `adarsh-saree-ghar` repository **Import** karo.
3. Deploy se pehle **Environment Variables** me ye chaar daalo:
   | Naam | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase service_role secret key |
   | `ADMIN_EMAIL` | Wahi owner email jo Supabase Auth me banaya tha |
4. **Deploy** dabao. 1–2 minute me website live ho jayegi, jaise
   `https://adarsh-saree-ghar.vercel.app`

Bas! Ye link WhatsApp par customers ko bhejo, dukaan ke board par QR code bana kar lagao,
aur Google Business Profile me bhi yehi link daalo taaki Google search/maps me dukaan dikhe.

---

## Roz ka kaam kaise hoga

### Owner (aap) — photo / MRP / price update
1. Mobile ya computer par kholo: `https://aapki-website.vercel.app/admin`
2. Owner email + password se login karo.
3. **Products** tab me photo chuno (mobile gallery se), naam, category, **MRP**,
   **fixed selling price** aur stock likho → **Product Website par Lagao**.
   Product turant customer website par dikhne lagega.
4. Price badalna ho to product ke neeche **✏️ Photo/MRP/Price Badlo** dabao,
   naya daam likhkar **Update Save Karo**.
5. **Orders** tab me naye order dikhenge. UPI payment aane par bank/UPI app me check karke
   **UPI Payment Mil Gaya ✓** dabao. Parcel bhejne par courier company + tracking ID
   likhkar status **Shipped** kar do — customer ko order check me dikh jayega.
6. **Delivery Settings** tab me delivery charge aur free-delivery wali rakam badal sakte ho.

### Customer — order kaise karegi
1. Website kholegi → category/search se saree/lehenga/burkha chune gi.
   Har product par MRP kata hua aur **Fixed Rate** saaf dikhega.
2. **Cart me Daalo** → naam, mobile, address likhkar delivery ya dukaan pickup chune gi.
3. Payment: **UPI** (QR code scan karke) ya **Cash on Delivery**.
4. Order ke baad **order code** (jaise `ASG-AB12CD`) milega. UPI payment ke baad
   transaction ID wahi likh degi.
5. Baad me website ke **Order Check Karo** page par order code + mobile number daalkar
   sthiti aur courier tracking dekh sakti hai.

---

## Suraksha (security) ki baatein
- Dashboard sirf `ADMIN_EMAIL` wale login se khulta hai; server har admin kaam se pehle
  ye check karta hai. Customer admin ka koi kaam nahi kar sakta.
- Order ka kul paisa hamesha **database ke fixed price** se server par banta hai —
  customer browser se daam badal nahi sakti.
- `SUPABASE_SERVICE_ROLE_KEY` sirf Vercel ke Environment Variables me rakho.
  GitHub, WhatsApp ya screenshot me kabhi mat bhejo.
- Owner password majboot rakho aur kisi ke saath share mat karo.

## Apne computer par chalana (developers ke liye)
```bash
npm install
cp .env.example .env.local   # isme apni Supabase values daalo
npm run dev                  # http://localhost:3000
```
Bina env vars ke bhi website khulti hai aur "shop setup pending" dikhati hai, crash nahi hoti.

## Technology
Next.js (App Router, TypeScript) + Supabase (Postgres database, Storage, Auth) + Vercel hosting.
Sab free tier par chalta hai.
