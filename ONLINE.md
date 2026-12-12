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

## Do‘stlar bilan sinov

MULTIPLAYER orqali xona oching. Kodni do‘stlaringizga bering. Co-op uchun 2–4 kishi bitta bobni boshlaydi. Sandbox’da bir vaqtda tahrir qilinsa, oxirgi kelgan xarita saqlanadi. Jamoa rejimlarida WASD bilan yuring va nishonni sichqoncha orqali belgilang. V mikrofonni yoqadi. Ovozli aloqa uchun HTTPS yoki localhost va mikrofon ruxsati kerak.

Bu xususiy xonalar uchun tajriba versiyasi. Xona egasi chiqsa yoki server qayta ishga tushsa, xona yopiladi. Co-op’da NPC va vazifa holatining bir qismi mijozlarda hisoblanadi. Server o‘yinchilardan kelgan ma’lumotlarga ishonadi. Xona kodini ommaga tarqatmang.

## Render

render.yaml bitta Node Web Service uchun tayyorlangan. Statik fayllar va /room WebSocket bir domenda ishlaydi. /health server holatini bildiradi. Xonalar tezkor xotirada turadi. Hozirgi hudud Frankfurt. O‘zbekiston serveri ulanmagan.
