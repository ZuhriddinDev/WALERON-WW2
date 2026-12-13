# WALERON WW2

## Mahalliy ishga tushirish

Node.js 24 bilan loyiha papkasida quyidagi buyruqlarni bajaring.

```sh
npm ci --include=dev
npm test
npm run build
npm start
```

Server terminalda portni ko‘rsatadi. Brauzerda shu port bilan localhost manzilini oching. Multiplayer uchun Node server kerak. Vite preview faqat statik fayllarni beradi.

## Boshqaruv

- X bilan yaqin eshik, seyf va qo‘shimcha transport bilan ishlang. Z bilan yoting. Past to‘siq oldida Space bosing.
- Yakka o‘yinda F6 oxirgi 20 soniyagacha harakatni qayta ko‘rsatadi. F7 foto rejimini ochadi. H interfeysni yashiradi. Escape bilan qayting. Replay barcha tovush va effektlarni yozmaydi.
- Sandbox’da Start va Finish joylashtiring, maqsad tanlang, PLAY TEST bilan tekshiring. P bilan muharrirga qayting. Xarita brauzerda saqlanadi. Boshqa qurilmaga ko‘chirish uchun JSON eksport qiling.
- 13-bob yakunidan so‘ng uyga qaytish epilogi ochiladi.

## Do‘stlar

MULTIPLAYER orqali xona oching. Kodni do‘stlaringizga bering. Co-op uchun 2–4 kishi bitta bobni boshlaydi. Sandbox’da bir vaqtda tahrir qilinsa, oxirgi kelgan xarita saqlanadi. Jamoa rejimlarida WASD bilan yuring va nishonni sichqoncha orqali belgilang. V mikrofonni yoqadi. Ovozli aloqa uchun HTTPS yoki localhost va mikrofon ruxsati kerak.

## Online Shooter

Tezkor o‘yin bir xil xarita va g‘alaba shartini tanlaganlarni ochiq jangga birlashtiradi. Birinchi ishtirokchi ketganda qolganlar o‘ynashda davom etadi. Ochiq xonada mikrofonni faqat boshqa ishtirokchilar sizni eshitishini istasangiz yoqing.

Yopiq jang uchun Xona yaratish tugmasini bosing. Do‘stingizga sakkiz belgili kodni yuboring. U kodni kiritsa, Boshlash tugmasini bosing.

Xona egasi 10 vs 10 uchun Vokzal, Eski shahar, O‘rmon lageri yoki Daryo portini tanlaydi. 60 vs 60 rejimi Katta frontda o‘tadi. Uchrashuv 10 daqiqa yoki bir jamoa 60 ochko olguncha davom etadi. 60 ochkolik rejimda qayta tug‘ilish hisobni kamaytirmaydi.

Xona yaratish yoki kod bilan kirish oldidan tomonni tanlang. Tanlangan jamoa to‘lgan bo‘lsa, server boshqa jamoaga o‘tkazadi. Xona egasi yakka o‘zi boshlashi ham mumkin. Har bir yangi ishtirokchi bot o‘rnini oladi. Mezbon chiqqanda xona yopiladi.

WASD yurish, sichqoncha bilan qarash, chap tugma otish, o‘ng tugma yaqinlashtirish, 1–4 sinf tanlash uchun. Katta frontda E yaqin transportga chiqish va tushish uchun ishlaydi. Vertolyot belgilangan balandlikda harakatlanadi.

## Film Studio

Yakka kampaniyada F6 orqali 15, 30 yoki 60 soniyali treyler tayyorlash mumkin. 9:16 vertikal kadrni, 1945 esa tarixiy filtrni yoqadi. Qisqa o‘yin yozuvlarida lavhalar takrorlanadi. Kampaniya, Free World va onlayn jangda F8 yozishni boshlaydi. Yana F8 bosilsa video brauzer orqali saqlanadi. Videoga 3D sahna va o‘yin audiosi yoziladi. Mikrofon, ovozli suhbat va HTML orqali chizilgan menyular kiritilmaydi. Kamera yo‘lini va subtitrlarni tahrirlash uchun Sandbox ichidagi Director Mode’dan foydalaning.

Yopiq xonaning egasi chiqsa, xona yopiladi. Server qayta ishga tushganda barcha xonalar yopiladi. Co-op’da NPC va vazifa holatining bir qismi mijozlarda hisoblanadi. Online Shooter’da harakatlanish, botlar va hisobni server boshqaradi. Xona kodini ommaga tarqatmang.

## Free World

Do‘stlar bo‘limida Free World tanlang. Xona kodini do‘stlaringizga yuboring va Boshlash tugmasini bosing. Vokzal yonidagi yettita nishon uchun umumiy hisob yuritiladi. X transportga o‘tkazadi, chap tugma otadi. E poyezd va obyektlar uchun.

## Render

https://waleron-ww2-online.onrender.com/ o‘yin va /room WebSocket xizmatini birga taqdim etadi. /health manzili server holatini bildiradi. Server qayta ishga tushganda xonalar yopiladi.

Eski waleron-ww2.onrender.com manzilidan yangi saytga yo‘naltiriladi. Faqat ochilgan eng yuqori bob raqami ko‘chadi. Boshqa mahalliy saqlovlar eski manzilga bog‘langan.

Render’dagi mavjud xizmat npm ci --omit=dev buyrug‘i bilan postinstall bosqichida Vite’ni ishga tushiradi. Mahalliy ishga tushirish uchun npm ci, npm run build va npm start buyruqlarini ketma-ket bajaring.
