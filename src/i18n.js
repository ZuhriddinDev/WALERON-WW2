// src/i18n.js
// Complete Trilingual Localization (UZ default / RU / EN) for WALERON: WW2 (ZS GAMES)

export const I18N = {
  UZ: {
    studio: 'ZS GAMES TAQDIM ETADI',
    gameTitle: 'WALERON: WW2',
    subtitle: '1941–1945 • GENERAL SHTAYNER IZIDAN 13 QISMLI HARBIY KAMPANIYA',
    continueBtn: 'KAMPANIYANI DAVOM ETTIRISH',
    newGameBtn: 'YANGI O‘YIN (1-QISM: POLIGON)',
    chaptersBtn: '13 QISM TANLASH',
    settingsBtn: 'SOZLAMALAR VA GRAFIKA',
    controlsBtn: 'BOSHQARUV TUGMALARI',
    unlockAllLabel: 'BARCHA 13 QISMNI OCHISH (TEST REJIMI)',
    backBtn: 'ORTGA QAYTISH',
    deployBtn: 'JANGGA KIRISH',
    resumeBtn: 'DAVOM ETTIRISH',
    restartBtn: 'QAYTA BOSHLASH',
    mainMenuBtn: 'ASOSIY MENYU',
    nextChapterBtn: 'KEYINGI QISMGA O‘TISH',
    qualityLabel: 'GRAFIKA SIFATI',
    sensLabel: 'SICHQONCHA SEZGIRLIGI',
    volumeLabel: 'OVOZ BALANDLIGI',
    wasmStatusLabel: 'WASM FIZIKA DVIJOGI',
    glbStatusLabel: 'YUKLANGAN .GLB MODELLAR',
    verifyGlbBtn: 'BARCHA 92 .GLB MODELNI 100% YUKLASH',
    loadingTitle: 'FRONT SEKTORI YUKLANMOQDA...',
    loadingAssets: '3D .GLB modellar va xarita tayyorlanmoqda',
    pausedTitle: 'O‘YIN TO‘XTATILDI',
    missionComplete: 'VAZIFA BAJARILDI!',
    missionFailed: 'JANGDA HALOK BO‘LDINGIZ',
    victoryFinaleTitle: 'G‘ALABA! GENERAL SHTAYNER BUNKERI YO‘Q QILINDI!',
    victoryFinaleDesc:
      '1945-yil, May. Siz General Volfgang Shtaynerning mustahkamlangan qo‘mondonlik bunkeriga yorib kirib, portlovchi zaryadlarni o‘rnatdingiz va butun yerosti qal’asini General Shtayner bilan birga kulga aylantirdingiz! WALERON: WW2 kampaniyasi sharaf bilan yakunlandi!',
    hudHealth: 'JON',
    hudStamina: 'CHIDAM',
    hudObjective: 'JANGOVAR VAZIFA',
    hudPrimary: 'ASOSIY',
    hudSecondary: 'TO‘PPONCHA',
    hudReloading: 'O‘QLANMOQDA...',
    hudLowAmmo: 'O‘Q KAM QOLDI [R]',
    promptPickupWeapon: '[E] Qurolni olish:',
    promptAmmoSupply: '[E] O‘q-dori va granata to‘ldirish',
    promptPlantBomb: '[E] Dinamit zaryadini o‘rnatish',
    promptObjectiveAction: '[E] Vazifani bajarish',
    promptExtract: 'EVAKUATSIYA ZONASIGA YUGURING!',
    countdownPrefix: 'BUNKER PORTLASHIGACHA:',
    poligonHint: 'POLIGON: Qurol stendlaridan [E] bilan qurol oling, nishonlarni oting, [G] Granata va [T] Tutun sinab ko‘ring, so‘ng Darvozaga boring!',
    controlsList: [
      ['W A S D', 'Harakatlanish'],
      ['SHIFT / SPACE', 'Yugurish / Sakrash'],
      ['C', 'O‘tirish (Okopda yashirinish)'],
      ['SICHQONCHA CHAP / O‘NG', 'O‘q uzish / Nishonga olish (ADS / Snayper)'],
      ['R', 'Qurolni qayta o‘qlash'],
      ['1 / 2', 'Asosiy qurol [1] / To‘pponcha [2]'],
      ['Q', 'Zaxira asosiy qurollarni almashtirish'],
      ['G / T', 'F-1 Granata [G] / Tutun pardasi [T]'],
      ['E', 'Qurol olish / O‘q-dori / Bomba o‘rnatish'],
      ['F', 'Taktik fonar (Bunker va tungi janglar)'],
    ],
  },
  RU: {
    studio: 'ZS GAMES ПРЕДСТАВЛЯЕТ',
    gameTitle: 'WALERON: WW2',
    subtitle: '1941–1945 • 13 ГЛАВ КАМПАНИИ: ОХОТА НА ГЕНЕРАЛА ШТАЙНЕРА',
    continueBtn: 'ПРОДОЛЖИТЬ КАМПАНИЮ',
    newGameBtn: 'НОВАЯ ИГРА (ГЛАВА 1: ПОЛИГОН)',
    chaptersBtn: 'ВЫБОР ГЛАВЫ (1–13)',
    settingsBtn: 'НАСТРОЙКИ И ГРАФИКА',
    controlsBtn: 'УПРАВЛЕНИЕ',
    unlockAllLabel: 'ОТКРЫТЬ ВСЕ 13 ГЛАВ (ДЛЯ ТЕСТА)',
    backBtn: 'НАЗАД',
    deployBtn: 'В БОЙ',
    resumeBtn: 'ПРОДОЛЖИТЬ',
    restartBtn: 'ЗАНОВО',
    mainMenuBtn: 'ГЛАВНОЕ МЕНЮ',
    nextChapterBtn: 'СЛЕДУЮЩАЯ ГЛАВА',
    qualityLabel: 'КАЧЕСТВО ГРАФИКИ',
    sensLabel: 'ЧУВСТВИТЕЛЬНОСТЬ МЫШИ',
    volumeLabel: 'ГРОМКОСТЬ ЗВУКА',
    wasmStatusLabel: 'ФИЗИЧЕСКИЙ ДВИЖОК WASM',
    glbStatusLabel: 'ЗАГРУЖЕНО .GLB МОДЕЛЕЙ',
    verifyGlbBtn: 'ЗАГРУЗИТЬ ВСЕ 92 .GLB МОДЕЛИ (100%)',
    loadingTitle: 'ЗАГРУЗКА ФРОНТОВОГО СЕКТОРА...',
    loadingAssets: 'Подготовка 3D .GLB моделей и карты',
    pausedTitle: 'ПАУЗА',
    missionComplete: 'ЗАДАНИЕ ВЫПОЛНЕНО!',
    missionFailed: 'ВЫ ПОГИБЛИ В БОЮ',
    victoryFinaleTitle: 'ПОБЕДА! БУНКЕР ГЕНЕРАЛА ШТАЙНЕРА УНИЧТОЖЕН!',
    victoryFinaleDesc:
      'Май 1945 года. Вы прорвались в укрепленный бункер генерала Вольфганга Штайнера, заложили взрывчатку и взорвали всю подземную цитадель вместе с генералом Штайнером внутри! Кампания WALERON: WW2 успешно завершена!',
    hudHealth: 'ОЗ',
    hudStamina: 'СИЛЫ',
    hudObjective: 'БОЕВАЯ ЗАДАЧА',
    hudPrimary: 'ОСНОВНОЕ',
    hudSecondary: 'ПИСТОЛЕТ',
    hudReloading: 'ПЕРЕЗАРЯДКА...',
    hudLowAmmo: 'МАЛО ПАТРОНОВ [R]',
    promptPickupWeapon: '[E] Взять оружие:',
    promptAmmoSupply: '[E] Пополнить боезапас и гранаты',
    promptPlantBomb: '[E] Заложить взрывчатку',
    promptObjectiveAction: '[E] Выполнить задачу',
    promptExtract: 'БЕГИТЕ К ТОЧКЕ ЭВАКУАЦИИ!',
    countdownPrefix: 'ДО ВЗРЫВА БУНКЕРА:',
    poligonHint: 'ПОЛИГОН: Возьмите оружие со стендов [E], поразите мишени, испытайте гранату [G] и дым [T], затем идите к воротам отправки!',
    controlsList: [
      ['W A S D', 'Передвижение'],
      ['SHIFT / SPACE', 'Бег / Прыжок'],
      ['C', 'Присесть (укрытие в окопе)'],
      ['ЛКМ / ПКМ', 'Огонь / Прицел (ADS / Снайпер)'],
      ['R', 'Перезарядка'],
      ['1 / 2', 'Основное оружие [1] / Пистолет [2]'],
      ['Q', 'Смена основного оружия арсенала'],
      ['G / T', 'Осколочная граната [G] / Дымовая шашка [T]'],
      ['E', 'Взять оружие / Боезапас / Заряд'],
      ['F', 'Тактический фонарь'],
    ],
  },
  EN: {
    studio: 'ZS GAMES PRESENTS',
    gameTitle: 'WALERON: WW2',
    subtitle: '1941–1945 • 13-CHAPTER CAMPAIGN: HUNT FOR GENERAL SHTAYNER',
    continueBtn: 'CONTINUE CAMPAIGN',
    newGameBtn: 'NEW CAMPAIGN (CH.01: POLIGON)',
    chaptersBtn: 'SELECT CHAPTER (1–13)',
    settingsBtn: 'SETTINGS & GRAPHICS',
    controlsBtn: 'CONTROLS',
    unlockAllLabel: 'UNLOCK ALL 13 CHAPTERS (TESTING)',
    backBtn: 'BACK',
    deployBtn: 'DEPLOY TO FRONT',
    resumeBtn: 'RESUME',
    restartBtn: 'RESTART CHAPTER',
    mainMenuBtn: 'MAIN MENU',
    nextChapterBtn: 'NEXT CHAPTER',
    qualityLabel: 'GRAPHICS QUALITY',
    sensLabel: 'MOUSE SENSITIVITY',
    volumeLabel: 'MASTER VOLUME',
    wasmStatusLabel: 'WASM PHYSICS ENGINE',
    glbStatusLabel: 'LOADED .GLB MODELS',
    verifyGlbBtn: 'LOAD & VERIFY ALL 92 .GLB MODELS (100%)',
    loadingTitle: 'LOADING FRONTLINE SECTOR...',
    loadingAssets: 'Preparing 3D .GLB assets and terrain',
    pausedTitle: 'PAUSED',
    missionComplete: 'MISSION ACCOMPLISHED!',
    missionFailed: 'KILLED IN ACTION',
    victoryFinaleTitle: 'VICTORY! GENERAL SHTAYNER’S BUNKER DESTROYED!',
    victoryFinaleDesc:
      'May 1945. You stormed General Wolfgang Shtayner’s fortified command bunker, planted timed demolition charges, and blew up the entire concrete fortress with General Shtayner inside! The WALERON: WW2 campaign is complete!',
    hudHealth: 'HP',
    hudStamina: 'STAMINA',
    hudObjective: 'CURRENT OBJECTIVE',
    hudPrimary: 'PRIMARY',
    hudSecondary: 'SIDEARM',
    hudReloading: 'RELOADING...',
    hudLowAmmo: 'LOW AMMO [R]',
    promptPickupWeapon: '[E] Pick up weapon:',
    promptAmmoSupply: '[E] Resupply Ammo & Grenades',
    promptPlantBomb: '[E] Plant Demolition Charge',
    promptObjectiveAction: '[E] Complete Objective',
    promptExtract: 'SPRINT TO EXTRACTION ZONE!',
    countdownPrefix: 'BUNKER DETONATION IN:',
    poligonHint: 'PROVING GROUND: Pick up .GLB weapons at racks [E], hit range targets, test Frag [G] & Smoke [T], then report to Deployment Gate!',
    controlsList: [
      ['W A S D', 'Move'],
      ['SHIFT / SPACE', 'Sprint / Jump'],
      ['C', 'Crouch (Trench Cover)'],
      ['LEFT / RIGHT CLICK', 'Fire / Aim Down Sights (ADS / Scope)'],
      ['R', 'Reload Weapon'],
      ['1 / 2', 'Primary Weapon [1] / Secondary Pistol [2]'],
      ['Q', 'Cycle Unlocked Primary Arsenal'],
      ['G / T', 'Frag Grenade [G] / Smoke Screen [T]'],
      ['E', 'Pick Up Weapon / Resupply / Plant Charge'],
      ['F', 'Tactical Flashlight'],
    ],
  },
};

export class I18nManager {
  constructor() {
    this.lang = localStorage.getItem('waleron_lang') || 'UZ';
    if (!I18N[this.lang]) this.lang = 'UZ';
    this.listeners = [];
  }

  setLang(lang) {
    if (!I18N[lang]) return;
    this.lang = lang;
    localStorage.setItem('waleron_lang', lang);
    this.listeners.forEach((cb) => cb(lang));
  }

  t(key) {
    return I18N[this.lang]?.[key] ?? I18N.UZ[key] ?? key;
  }

  pick(trilingualObj) {
    if (!trilingualObj) return '';
    if (typeof trilingualObj === 'string') return trilingualObj;
    return trilingualObj[this.lang] || trilingualObj.UZ || trilingualObj.EN || '';
  }

  onChange(cb) {
    this.listeners.push(cb);
  }
}
