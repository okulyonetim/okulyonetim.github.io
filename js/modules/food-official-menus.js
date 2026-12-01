/* Koruk Asistan — Resmî ortak yemek listeleri (taşımalı okullar): yalnız veri; mantık food-menu.js (tohumlama) ve dashboard.js (Ana Sayfa kartı) içindedir.
 * Anahtar 'YYYY-AA', değer {gün: [kalemler]}. Bir ayın menüsü kayıtlı değilse (hiç kalem yoksa) bu liste kullanılır; kayıt varsa her zaman kayıt geçerlidir.
 * Yeni ay eklemek için yalnızca bir sabit tanımlayıp en alttaki tabloya satır eklemek yeterlidir.
 */
(function(global){
'use strict';
/* 2026 Aralık Taşımalı Okullar Ortak Yemek Listesi (30.11.2026 onaylı) — yalnızca Aralık 2026 menüsü boşsa ilk kurulum verisi olarak kullanılır. */
const OFFICIAL_FOOD_MENU_2026_12=Object.freeze({
  1:['Kuru Köfte','Makarna','Ayran','Ekmek(75 g)'],
  2:['Etli Kuru Fasulye','Pirinç Pilavı','Kakaolu Kek','Ekmek(75 g)'],
  3:['Orman Kebabı','Bulgur Pilavı','Mevsim Meyvesi','Ekmek(75 g)'],
  4:['Tavuk Sote','Şehriyeli Pirinç Pilavı','Yoğurt','Ekmek(75 g)'],
  7:['Mevsim Türlü','Makarna','Ayran','Ekmek(75 g)'],
  8:['Etli Nohut','Bulgur Pilavı','Turşu','Ekmek(75 g)'],
  9:['Patates Musakka','Makarna','Mevsim Meyvesi','Ekmek(75 g)'],
  10:['Tavuk Haşlama','Bulgur Pilavı','Salata','Ekmek(75 g)'],
  11:['Tas Kebabı','Mercimek Çorbası','Meyve','Ekmek(75 g)'],
  14:['Patlıcan Musakka','Bulgur Pilavı','Havuçlu Tarçınlı Kek','Ekmek(75 g)'],
  15:['Terbiyeli Köfte','Makarna','Ayran','Ekmek(75 g)'],
  16:['Tavuk Sote','Pirinç Pilavı','İrmik Helvası','Ekmek(75 g)'],
  17:['Etli Barbunya','Pirinç Pilavı','Mevsim Salata','Ekmek(75 g)'],
  18:['Salçalı Tavuk','Pirinç Pilavı','Cacık','Ekmek(75 g)'],
  21:['Tas Kebabı','Bulgur Pilavı','Ayran','Ekmek(75 g)'],
  22:['Kıymalı Makarna','Ezogelin Çorba','Yoğurt','Ekmek(75 g)'],
  23:['Etli Sulu Patates','Şehriyeli Pirinç Pilavı','Mevsim Salata','Ekmek(75 g)'],
  24:['Haşlanmış Tavuk','Salça Soslu Bulgur Pilavı','Haydari','Ekmek(75 g)'],
  25:['Etli Kuru Fasulye','Pirinç Pilavı','Karışık Turşu','Ekmek(75 g)'],
  28:['Etli Havuçlu Bezelye','Köri Soslu Makarna','Mevsim Salata','Ekmek(75 g)'],
  29:['Mercimek Çorbası','Tavuklu Bulgur Pilavı','Meyve','Ekmek(75 g)'],
  30:['İzmir Köfte','Soslu Makarna','Ayran','Ekmek(75 g)'],
  31:['Etli Nohut','Bulgur Pilavı','Şam Tatlısı','Ekmek(75 g)']
});

/* 2026 Kasım Ortak Yemek Listesi — yalnızca Kasım 2026 menüsü boşsa ilk kurulum verisi olarak kullanılır. */
const OFFICIAL_FOOD_MENU_2026_11=Object.freeze({
  2:['Tavuklu Bahçıvan Kebabı','Bulgur Pilavı','Ayran','Ekmek(75 g)'],
  3:['Kıymalı Kabak Musakka','Soslu Makarna','Şekerpare','Ekmek(75 g)'],
  4:['Mercimek Çorbası','Etli Patates Oturtma','Mandalina','Ekmek(75 g)'],
  5:['Etli Nohut','Pirinç Pilavı','Yoğurt','Ekmek(75 g)'],
  6:['Sebzeli Tavuk','Bulgur Pilavı','Salata','Ekmek(75 g)'],
  9:['Et Sote','Soslu Makarna','Ayran','Ekmek(75 g)'],
  10:['Yayla Çorbası','Kıymalı Patates','Elma','Ekmek(75 g)'],
  11:['Sebzeli Tavuk','Soslu Makarna','Şekerpare','Ekmek(75 g)'],
  12:['Güveç','Şehriyeli Pirinç Pilavı','Ayran','Ekmek(75 g)'],
  13:['İzmir Köfte','Soslu Makarna','Salata','Ekmek(75 g)'],
  /* 16-20 Kasım Ara Tatil */
  23:['Etli Kuru Fasulye','Pirinç Pilavı','Yoğurt','Ekmek(75 g)'],
  24:['Etli Patates Oturtma','Salçalı Bulgur Pilavı','Kek/Kurabiye','Ekmek(75 g)'],
  25:['Tavuk Haşlama','Soslu Makarna','Ayran','Ekmek(75 g)'],
  26:['Etli Türlü','Mercimek Çorbası','Salata','Ekmek(75 g)'],
  27:['Patlıcan Musakka','Pirinç Pilavı','Ayran','Ekmek(75 g)'],
  30:['Tavuk Sote','Bulgur Pilavı','Mandalina','Ekmek(75 g)']
});

/* 2026 Ekim Ortak Yemek Listesi — yalnızca Ekim 2026 menüsü boşsa ilk kurulum verisi olarak kullanılır. */
const OFFICIAL_FOOD_MENU_2026_10=Object.freeze({
  1:['Kıymalı Kabak Musakka','Bulgur Pilavı','Ayran','Ekmek(75 g)'],
  2:['Tas Kebabı','Bezelyeli Pirinç Pilavı','Ayran','Ekmek(75 g)'],
  5:['Etli Taze Fasulye','Yayla Çorbası','İrmik Helvası','Ekmek(75 g)'],
  6:['Terbiyeli Köfte','Fırında Patates','Ayran','Ekmek(75 g)'],
  7:['Fırın Tavuk','Soslu Makarna','Ayran','Ekmek(75 g)'],
  8:['Etli Patates','Bulgur Pilavı','Çoban Salata','Ekmek(75 g)'],
  9:['Kıymalı Barbunya','Pirinç Pilavı','Turşu','Ekmek(75 g)'],
  12:['Orman Kebabı','Şehriyeli Pirinç Pilavı','Meyve','Ekmek(75 g)'],
  13:['Sebzeli Tavuk','Mercimek Çorbası','Yoğurt','Ekmek(75 g)'],
  14:['Güveç','Pirinç Pilavı','Haydari','Ekmek(75 g)'],
  15:['Kuru Köfte','Bulgur Pilavı','Salata','Ekmek(75 g)'],
  16:['Ezogelin Çorba','Tavuklu Köri Soslu Makarna','Meyve','Ekmek(75 g)'],
  19:['Etli Kuru Fasulye','Bulgur Pilavı','Meyve','Ekmek(75 g)'],
  20:['Et Sote','Bezelyeli Pirinç Pilavı','Haydari','Ekmek(75 g)'],
  21:['Tavuk Haşlama','Soslu Makarna','Ayran','Ekmek(75 g)'],
  22:['Kıymalı Bezelye','Mercimek Çorbası','Salata','Ekmek(75 g)'],
  23:['Patates Oturtma','Salçalı Bulgur Pilavı','Kek/Kurabiye','Ekmek(75 g)'],
  26:['Patlıcan Musakka','Bulgur Pilavı','Yoğurt','Ekmek(75 g)'],
  27:['Tavuklu Şehriyeli Nohut Ç.','Pirinç Pilavı','Sigara Böreği','Ekmek(75 g)'],
  28:['Etli Taze Fasulye','Sade Makarna','Ayran','Ekmek(75 g)'],
  30:['Kıymalı Kabak Musakka','Soslu Makarna','Şekerpare','Ekmek(75 g)']
});

global.FoodOfficialMenus=Object.freeze({'2026-10':OFFICIAL_FOOD_MENU_2026_10,'2026-11':OFFICIAL_FOOD_MENU_2026_11,'2026-12':OFFICIAL_FOOD_MENU_2026_12});
})(window);
