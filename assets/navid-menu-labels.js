(() => {
  'use strict';
  const NAVID = 'a0af9735-5ea0-4dde-aa44-0c5fbb208c2b';
  const ITEMS = {
  "12199df4-861e-4264-bf9c-6d1cbd8d970b": [
    "سینی مخصوص نوید — دو نفره",
    "Navid Special Platter (2 People)"
  ],
  "ea736af3-6bc8-4b95-a6e2-d4e270f1c314": [
    "سینی مخصوص نوید — سه نفره",
    "Navid Special Platter (3 People)"
  ],
  "71b5ed7f-cd27-44cd-80df-a2ceb6839b38": [
    "سینی مخصوص نوید — چهار نفره",
    "Navid Special Platter (4 People)"
  ],
  "6b1cb369-f9b3-44ee-9fef-0ceb9806bd84": [
    "سینی مخصوص نوید — پنج نفره",
    "Navid Special Platter (5 People)"
  ],
  "c71e093d-9d91-4fac-8e90-fb90ef326e0f": [
    "چلو گردن",
    "Chelow with Neck Meat"
  ],
  "0507c1b9-881a-42f9-912c-7937e73f671c": [
    "قابلی گردن",
    "Qabili with Neck Meat"
  ],
  "b3b4697c-875b-49c2-8fb0-bf6fc2dd4f1a": [
    "کیچری گردن",
    "Kichiri with Neck Meat"
  ],
  "99c413d1-da31-40bf-9b7d-57e0dfdceaf4": [
    "کیچری ماهیچه",
    "Kichiri with Shank"
  ],
  "86fca069-8882-4b7c-8408-782a151b1228": [
    "قابلی ماهیچه",
    "Qabili with Shank"
  ],
  "c7d8530f-0773-480d-8065-11fb392802ca": [
    "پلو ماهیچه",
    "Shank Pulao"
  ],
  "a474bf6c-8c70-438e-9016-20fbae925627": [
    "کیچری گوشت",
    "Kichiri with Meat"
  ],
  "12d87bf1-5840-4da2-b995-b4bf0a3b9be2": [
    "قابلی گوشت گوسفند",
    "Qabili with Mutton"
  ],
  "fda0645c-7487-4f88-87aa-9bf93622f113": [
    "چلو جوجه",
    "Chelow with Grilled Chicken"
  ],
  "c1f4e3a7-a6b5-463b-8222-349e6a3b07e0": [
    "کیچری کوبیده",
    "Kichiri with Koobideh"
  ],
  "6069b73d-1c71-4182-8901-ff0ee294fdeb": [
    "چلو کوفته",
    "Chelow with Kofta"
  ],
  "70af4f4a-0133-4193-a559-45d939003a65": [
    "کوفته",
    "Kofta"
  ],
  "f1e86341-5d89-4d1f-9234-8071bb272306": [
    "قابلی ساده",
    "Plain Qabili"
  ],
  "15165e37-5610-4000-b320-bb79ac6c7b19": [
    "پلو سبزی قیمه",
    "Greens Pulao with Qeema"
  ],
  "121c3fc8-b33c-4bb8-8183-2b5a1eb9e3ef": [
    "کباب پشتی ماهیچه",
    "Poshti Shank Kebab"
  ],
  "f87406d4-64c2-4d8f-92c5-3860a450bd86": [
    "بال و پاچین (یک کیلو)",
    "Chicken Wings and Drumettes (1 kg)"
  ],
  "5eaadb1c-63cb-46ac-bde7-5cb62d8fbd7b": [
    "کباب روش",
    "Rosh Kebab"
  ],
  "efe862b7-d14e-47bc-9ba4-34f4c5042dd7": [
    "کباب دیگی مرغ",
    "Pot-Cooked Chicken Kebab"
  ],
  "3b93fe19-6bb1-4c8e-b990-08ea6c812762": [
    "کباب سیخی",
    "Skewered Kebab"
  ],
  "d8a0dfcd-5d5d-4aff-b14a-c6680228c1b8": [
    "کباب جوجه",
    "Grilled Chicken Kebab"
  ],
  "288cf121-e890-4888-8023-5324ee594c0c": [
    "پیتزا مخصوص خانواده",
    "Family Special Pizza"
  ],
  "44880eb5-a2a2-40f2-821b-f221ff826703": [
    "پلو گوشت",
    "Meat Pulao"
  ],
  "5f1789e6-caaa-4302-870d-38cdca852bf0": [
    "چلو کوبیده",
    "Chelow with Koobideh"
  ],
  "ab8d0bb5-2d93-44c6-8da0-c5c2b4291a17": [
    "قابلی کوبیده",
    "Qabili with Koobideh"
  ],
  "5a2d40a8-a40c-4a9e-b996-36f10fba8b9a": [
    "چلو مرغ",
    "Chelow with Chicken"
  ],
  "01a85a45-0fd2-4fd9-88cb-a714e2caa61c": [
    "منتو",
    "Mantu"
  ],
  "6b9af371-311a-499d-a2fe-d993d3d791dc": [
    "کیچری ساده",
    "Plain Kichiri"
  ],
  "eec3f57d-9c2c-49b1-b625-0d3e2d303fdf": [
    "پلو ساده",
    "Plain Pulao"
  ],
  "3e369d5f-4fb6-4b8f-b115-015526a19d68": [
    "کرایی شینواری",
    "Shinwari Karahi"
  ],
  "ddf63e18-705f-4ce2-804d-bd9fd8b8b963": [
    "کرایی گوشت مرغ",
    "Chicken Karahi"
  ],
  "757a672c-a984-4c2c-8b6b-36e57b9955c7": [
    "کباب چوپان",
    "Chopan Kebab"
  ],
  "3a98b58e-7354-4df4-b6a2-84e24f1d36de": [
    "کباب دیگی ماهیچه",
    "Pot-Cooked Shank Kebab"
  ],
  "5a164c3e-2b27-4291-8985-f267343ce91b": [
    "کباب دیگی",
    "Degi Kebab"
  ],
  "a971b5d6-8b7d-4339-8b55-78c9f9122287": [
    "کباب پشتی",
    "Poshti Kebab"
  ],
  "dc1f3ee2-bff0-4eb2-a635-a2db7e7b8fbe": [
    "اکبر جوجه",
    "Akbar Joojeh"
  ],
  "5a707bad-51c3-4b14-afb9-a01ae5ce29ef": [
    "کباب جگر",
    "Liver Kebab"
  ],
  "b4a90156-6a86-4f9f-b8ca-33454db02783": [
    "کباب کوبیده",
    "Koobideh Kebab"
  ],
  "646c0824-b303-4337-bcc9-ddbc32f8b9fd": [
    "پیتزا گوشت خانواده",
    "Family Meat Pizza"
  ],
  "82d1c2a1-3b39-4509-998d-4628dcad7a20": [
    "پیتزا معمولی خانواده",
    "Regular Family Pizza"
  ],
  "edade931-2517-488c-81b9-b31733ed1f86": [
    "پیتزا مخصوص نوید",
    "Navid Special Pizza"
  ],
  "d5bcea15-93c8-466f-9bb1-58a316632ce3": [
    "پیتزا پپرونی (فلفلی)",
    "Spicy Pepperoni Pizza"
  ],
  "8b8ebb0b-74ba-4972-8208-9f2584d46bb8": [
    "پیتزا مخلوط",
    "Mixed Pizza"
  ],
  "fa85940a-639b-45ef-8555-992eb5c2540b": [
    "پیتزا سبزیجات",
    "Vegetable Pizza"
  ],
  "6273ed1f-5bd7-4a47-a1db-4b1f7671cb72": [
    "پیتزا تنوری",
    "Tandoor-Roasted Pizza"
  ],
  "724e28fb-a43d-4ad1-9010-d4d0fa81d6cf": [
    "پیتزا گوشت",
    "Meat Pizza"
  ],
  "190ac2e5-894d-4b67-bdf2-4d1b67fc4448": [
    "پیتزا قارچ و مرغ",
    "Chicken and Mushroom Pizza"
  ],
  "271100ae-0ca8-462b-96ad-532c9116ff3f": [
    "پیتزا مرغ",
    "Chicken Pizza"
  ],
  "aa46b6e1-cddc-435a-826b-5fa171c33c59": [
    "برگر ممتاز",
    "Momtaz Burger"
  ],
  "8ab7ef29-37bb-44be-897f-8a8614ad3353": [
    "ساندویچ تنوری",
    "Tandoori Sandwich"
  ],
  "5df1de8a-f437-4e46-a31c-2ded27ee6d00": [
    "برگر مخصوص نوید",
    "Navid Special Burger"
  ],
  "da00b5be-e958-4229-8510-31b62405964f": [
    "ساندویچ قارچ و مرغ",
    "Chicken and Mushroom Sandwich"
  ],
  "b9142810-957f-4cc0-9ea1-1496b70709dd": [
    "برگر ساده",
    "Plain Burger"
  ],
  "abe3562f-feac-41b0-831a-a2adb40e402d": [
    "ران گوسفند تنوری",
    "Tandoor-Roasted Sheep Leg"
  ],
  "614c483d-1540-4d9c-85af-0aa9e9c56573": [
    "دست گوسفند تنوری",
    "Tandoor-Roasted Sheep Shoulder"
  ],
  "4ef092d8-466a-404b-a00b-bece7936e391": [
    "گردن گوسفند تنوری",
    "Tandoor-Roasted Sheep Neck"
  ],
  "cb720e88-8543-4f39-8d07-973d39706d5c": [
    "ماهی تنوری",
    "Tandoor-Roasted Fish"
  ],
  "90d68763-ba84-4d4b-a79b-ba80b86183c8": [
    "فرانس برگر",
    "France Burger"
  ],
  "821e2e64-5358-4298-94a4-ede84a85f1c5": [
    "دای برگر",
    "Dai Burger"
  ],
  "009070ea-e6a9-4947-aa50-e1e205e6661b": [
    "چیز برگر",
    "Cheeseburger"
  ],
  "697a0031-5af9-43d1-9991-ac37a1ab4d45": [
    "ساندویچ مرغ",
    "Chicken Sandwich"
  ],
  "8d164186-5289-407a-bd77-257464721db2": [
    "ساندویچ کالباس",
    "Cold Cut Sandwich"
  ],
  "e304ff35-c835-4bdd-8953-f437d00d8ec2": [
    "قبرغه گوسفند تنوری",
    "Tandoor-Roasted Sheep Ribs"
  ],
  "c3936258-515d-4f56-b223-3e518b3289c1": [
    "گوسفند تنوری فی کیلو",
    "Tandoor-Roasted Sheep (per kg)"
  ],
  "985b0905-91aa-4a6a-a307-40bf1d58b44f": [
    "پشتی تنوری",
    "Tandoori Poshti"
  ],
  "cf41dd0e-c5f6-4715-8529-7f2fcef7bbba": [
    "هاندی مرغ",
    "Chicken Handi"
  ],
  "cb58610b-beeb-4320-ac8d-9f3d4e5886da": [
    "بریانی گوشت گوسفند",
    "Mutton Biryani"
  ],
  "d3bf6bab-4148-433e-9e3a-e7fb9f63cb9e": [
    "بریانی ساده",
    "Plain Biryani"
  ],
  "ca32036f-46e3-45ac-9b4c-0f630a8898aa": [
    "دیزی ۲ نفره",
    "Dizi (2 People)"
  ],
  "62a69f1b-abb8-4b7f-978b-4a1137d7f1d9": [
    "قابلی سینگل",
    "Single Qabili"
  ],
  "5282e48d-055d-4a9f-b397-06720fd3f3ea": [
    "قابلی مولنگ ۱ نفره",
    "Qabili Molang (1 Person)"
  ],
  "25441fb5-8e52-4c90-ad8e-03013baecde4": [
    "بریانی ماهیچه",
    "Shank Biryani"
  ],
  "3054ee9a-7bd9-4d1a-b648-44f2c4d5f790": [
    "بریانی گوشت مرغ",
    "Chicken Biryani"
  ],
  "da86dc98-4a65-4ede-8e5f-420723540fb1": [
    "چپس",
    "Fries"
  ],
  "f64ab8ae-6c9a-402a-aeb9-3d304ab27363": [
    "دیزی ۱ نفره",
    "Dizi (1 Person)"
  ],
  "2c65a5f4-c8ba-4f7f-80ed-bbf38f1ff33f": [
    "قابلی دبل",
    "Double Qabili"
  ],
  "8165f581-7447-4ecf-a0ac-7a8eed6ac68d": [
    "قابلی مولنگ ۲ نفره",
    "Qabili Molang (2 People)"
  ],
  "ae34771d-4eff-4b9b-9fdd-371ec768be4b": [
    "قابلی مولنگ ۳ نفره",
    "Qabili Molang (3 People)"
  ],
  "1b0dc994-8ec2-4cea-8b84-714d82e9effd": [
    "پیتزا قارچ و گوشت",
    "Meat and Mushroom Pizza"
  ],
  "990528b8-afaa-48e5-823d-cb08f454bae3": [
    "پیتزا مخصوص مرغ",
    "Special Chicken Pizza"
  ],
  "e0a008c0-cc40-4fe5-8f86-807735d3f751": [
    "قابلی مولنگ ۴ نفره",
    "Qabili Molang (4 People)"
  ]
};
  const CATEGORIES = {
  "464cc995-08e4-4b42-bbff-7c08ff42a54d": [
    "سینی مخصوص نوید",
    "Navid Special Platters"
  ],
  "8bfe5f36-f6e9-4711-b374-bc0d9be95284": [
    "برنج و گوشت",
    "Rice and Meat"
  ],
  "3cfaa035-f1df-46b7-aca4-a54673e617f3": [
    "کباب و کرایی",
    "Kebabs and Karahi"
  ],
  "d6948298-90db-4c9c-891c-0c209b36734e": [
    "ساندویچ و پیتزا — پیتزا",
    "Sandwiches and Pizza: Pizza"
  ],
  "320e7f2d-8742-44cf-9d9c-702aef4ad023": [
    "انواع ساندویچ‌ها",
    "Sandwiches"
  ],
  "0415b875-8598-4d1e-9cae-77d1ddb6d19f": [
    "غذاهای تنوری و هاندی",
    "Tandoori and Handi Dishes"
  ],
  "8a3163fa-68b0-46b4-9426-fc7872f9f885": [
    "غذاهای هندی و پاکستانی و دیزی",
    "Indian and Pakistani Dishes and Dizi"
  ],
  "133f320e-cc5c-4375-af08-c83af55a9860": [
    "انواع دیزی‌ها",
    "Dizi"
  ],
  "e924a536-fecf-4983-9b92-1e7af5e21666": [
    "قابلی مولنگ",
    "Qabili Molang"
  ]
};

  function englishEntries(rows, translations) {
    if (!Array.isArray(rows)) return rows;
    return rows.map(row => {
      if (!row || !Object.hasOwn(translations, String(row.id))) return row;
      const [sourceName, englishName] = translations[String(row.id)];
      // A source name change belongs to the restaurant, not to this display correction.
      if (row.name !== sourceName) return row;
      return { ...row, name: englishName, name_dari: row.name_dari || sourceName };
    });
  }

  function localizeNavidMenu(restaurant, menu) {
    if (restaurant?.id !== NAVID || !restaurant._browse_menu_preview || !Array.isArray(menu?.items)) return menu;
    return { ...menu, items: englishEntries(menu.items, ITEMS), categories: englishEntries(menu.categories, CATEGORIES) };
  }

  if (typeof module === 'object' && module.exports) module.exports = { localizeNavidMenu };
  // Run after image assignments, which still match the original exact source names.
  if (typeof getMenu === 'function') {
    const originalGetMenu = getMenu;
    getMenu = async function getMenuWithNavidEnglishLabels(restaurant, ...args) {
      return localizeNavidMenu(restaurant, await originalGetMenu(restaurant, ...args));
    };
  }
})();
