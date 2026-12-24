# Doğukan Ağca, portfolyo

https://ddogukanagca.github.io

Tek bir küp tahta var; her proje aynı 1215 küpün yeniden dizilmesiyle kuruluyor. Kurulum ve derleme gerekmez.

## Bakmak için

    node testler/sunucu.mjs

Sonra http://localhost:5610 adresini aç. (`index.html` dosyasına çift tıklamak yetmez, tarayıcı modülleri dosyadan açmaz.)

## Neyi nerede değiştiririm?

| İstek | Dosya |
|---|---|
| Türkçe yazılar, bağlantılar, e-posta | `index.html` |
| İngilizce yazılar, çalışırken değişen mesajlar | `js/ceviri.js` |
| Bir projenin sahnesi, gökyüzü rengi, kamerası | `js/sahneler.js` |
| Yazı tipi, düğmeler, telefon düzeni | `stil.css` |
| Labirent, XOX, yılan, araba hesapları | `js/algoritma.js` |
| Küplerin geçişleri | `js/tahta.js` |
| Morpik dili ve örnekleri, Morpik AI araması | `js/morpikdili.js`, `js/asistan.js` |

Yeni proje eklemek:
1. `index.html` içinde bir `<section>` kopyala, `js/sahneler.js` içinde aynı adla bir sahne sınıfı yaz.
2. `js/sahneler.js` içindeki `ARSALAR` listesinde bir boş arsayı (`bos`) bina satırına çevir.
3. `index.html` içindeki `tabelalar` listesinde aynı sıradaki "Yakında" yazısını (üstüne gelince çıkan ad) projenin bağlantısı yap.

## Test

    node --test testler/test.mjs

## Kullanılanlar

Three.js ve Motion (MIT), Handjet ve Onest yazı tipleri (OFL). Hepsi klasörün içinde, dışarıdan bir şey yüklenmez.
