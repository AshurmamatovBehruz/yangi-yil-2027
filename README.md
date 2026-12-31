# Yangi yil 2027 — Interaktiv tabrik va Qorbobo yasash

2027-yil uchun realistik qishki manzara, nozik bezaklar, miltillovchi yulduzlar va yerga yog‘ayotgan qordan interaktiv **Qorbobo yasash** imkoniyatiga ega tabrik sahifasi.

## Xususiyatlar
- **Realistik qishki fon** (`bg-winter.jpg`): oydin tungi qarag‘ayzor, nafis iliq chiroqlar va qorli maydon.
- **Sovg‘a ochish animatsiyasi** va klassik iliq ohangli musiqa (`Web Audio API`).
- **Shaxsiy havola**: URL ga `?Bekjahon` (yoki `?ism=Bekjahon` / `#Bekjahon`) qo‘shilsa, tabrik shu ism bilan chiqadi.
- **Telegram/WhatsApp preview karta**: `Open Graph` meta teglari qo‘shilgan — havola yuborilganda chiroyli qishki rasm va sarlavha bilan ko‘rinadi.
- **Yog‘gan qordan Qorbobo yasash**:
  - Pastdagi qor ustida sudrab (yoki «Qor yig‘ish» tugmasi bilan) 3 ta shar yasang va ustma-ust qo‘ying.
  - Ko‘zlar, sabzi burun, tugmalar, novda qo‘llar, sharf (4 xil rang) va bosh kiyim (shlyapa / qalpoq) tanlang.
  - Tayyor tabrik va qorboboni PNG rasm sifatida saqlab oling.
- **Nafis salyutlar**: osmonni bosib oltin va marvarid rangli salyutlar uchiring.

## GitHub Pages ga joylash
1. GitHub da yangi public repository yarating (masalan, `yangi-yil-2027`).
2. Ushbu papkadagi barcha fayllarni (`index.html`, `styles.css`, `app.js`, `bg-winter.jpg`, `.nojekyll`) repository ildiziga yuklang.
3. **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `/ (root)` → Save** ni tanlang.
4. Bir necha daqiqada saytingiz `https://<username>.github.io/yangi-yil-2027/` manzilida ochiladi.
