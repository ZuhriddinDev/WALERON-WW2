# WALERON WW2 — front kundaligi

## Kampaniya shtabi

Kampaniyani oching. Stol ustidagi raqamni bosing yoki **Boblar** orqali ro‘yxatga o‘ting. Qizil belgilar ochilgan boblarni bildiradi. Sichqoncha bilan kamerani aylantiring, g‘ildirak bilan yaqinlashing. Radio va xotira taxtasini bosish mumkin.

Devorda oxirgi boblardan uchta kadr saqlanadi. Birinchi o‘yinda kadrlarga ajratilgan joylar bo‘sh turadi. Kadrlar va jangchilar ro‘yxati faqat shu brauzerda qoladi.

## Sandbox

Kampaniya tugmasi ostida joylashgan. Ro‘yxatdan model tanlang va katakli maydonni bosing. Sichqonchani surib kamerani aylantiring. **45°** keyingi obyekt yo‘nalishini o‘zgartiradi. **O‘chirish** rejimida obyektni bosing. **↶** oxirgi amalni bekor qiladi. **Ko‘rish** kataklarni yashirib, kamerani aylantiradi. Tahrirlashga qaytish uchun shu tugmani yana bosing.

Bitta 80 × 80 metrlik sahnaga 300 tagacha model joylashtirish mumkin. Sahna avtomatik saqlanadi. Sandbox sahna muharriri bo‘lib, unda kampaniya vazifalari va jang simulyatsiyasi ishga tushmaydi.

## Hikoyadagi tanlovlar

- **3-bob.** Oq belgi yaqinida Viktorni toping. H bilan yordam bering yoki J bilan o‘tib keting. Shahar aholisini ham evakuatsiya qiling. Qaroringiz 5-bobdagi yordamga ta’sir qiladi.
- **6-bob.** O‘rmondagi yo‘qolgan guruhga yaqinlashib H ni bosing.
- **10-bob.** Iskaladagi dengizchilarga yordam berish uchun H ni bosing.
- **12-bob.** Oldin topilgan razvedka papkasi bilan g‘arbiy yo‘ldagi belgiga boring. H bilan yerosti mahallasiga tushing. Qizil bayroq tomondan chiqing yoki J bilan ortga qayting.
- **13-bob.** Radio suhbatida H yoki J bilan javob bering. Arxiv haqidagi qaror va oldingi qutqaruvlar uch xil epilogdan birini ochadi.

M xaritani ochadi. Space kinematografik sahnani o‘tkazadi. Shtab va Sandbox'dan Escape bilan qaytish mumkin. Qarorlar, vayronalar va sahna brauzerning mahalliy xotirasida saqlanadi.

## Tekshiruv

- `npm run build`
- `node --test tests/*.test.js`
- Blender 4.2 bilan yangi modellarni qayta yaratish uchun loyiha katalogida `blender --background --factory-startup --python-exit-code 1 --python art/build_life.py` buyrug‘ini ishlating. Natijalar `art/frontlife.blend` va `public/models/life/frontlife.glb` fayllariga yoziladi.

Grafika sozlamalarida Low, Medium, High va Ultra bor. Yangi o‘simliklar masofa bo‘yicha bo‘laklarga ajratiladi, yaqin va uzoq variantlar bitta GLB faylidan olinadi. Ovozli suhbat mahalliy o‘zbekcha ovoz mavjudligiga bog‘liq. Musiqa Web Audio orqali sintezlanadi.
