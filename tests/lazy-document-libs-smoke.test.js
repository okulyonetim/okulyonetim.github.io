const fs = require('fs');
const assert = require('assert');

const index = fs.readFileSync('index.html','utf8');
const viewer = fs.readFileSync('js/modules/document-viewer.js','utf8');
const documents = fs.readFileSync('js/modules/documents.js','utf8');

assert(!index.includes('<script src="assets/vendor/xlsx.full.min.js"></script>'), 'SheetJS ilk açılıştan çıkarılmalı.');
assert(!index.includes('<script src="assets/vendor/exceljs.min.js"></script>'), 'ExcelJS ilk açılıştan çıkarılmalı.');
assert(!index.includes('<script src="assets/vendor/pdf/pdf.min.js"></script>'), 'PDF.js ilk açılıştan çıkarılmalı.');
assert(!index.includes('<script src="assets/vendor/docx-preview.min.js"></script>'), 'docx-preview ilk açılıştan çıkarılmalı.');
assert(documents.includes("s.src='js/modules/document-viewer.js'"), 'Documents V2 gerçek viewer modülünü kullanım anında lazy-load etmeli.');
assert(!documents.includes('js/dokuman-okuyucu.js'), 'Emekli root viewer yolu geri dönmemeli.');
assert(!documents.includes('pdfjsLib.getDocument'), 'Documents ana modülü PDF.js motorunu içine gömmemeli.');
assert(!documents.includes('new ExcelJS.Workbook()'), 'Documents ana modülü ExcelJS motorunu içine gömmemeli.');
assert(viewer.includes("const PDFJS='assets/vendor/pdf/pdf.min.js'"), 'PDF.js lazy-load URL tanımı bulunmalı.');
assert(viewer.includes('async function pdfReady()'), 'PDF.js hazır olma yükleyicisi bulunmalı.');
assert(viewer.includes('await pdfReady();'), 'PDF açılırken PDF.js beklenmeli.');
assert(viewer.includes("const EXCELJS='assets/vendor/exceljs.min.js'"), 'ExcelJS lazy-load URL tanımı bulunmalı.');
assert(viewer.includes("const SHEETJS='assets/vendor/xlsx.full.min.js'"), 'SheetJS lazy-load URL tanımı bulunmalı.');
assert(viewer.includes("const DOCX='assets/vendor/docx-preview.min.js'"), 'docx-preview lazy-load URL tanımı bulunmalı.');
assert(viewer.includes('async function excelJsReady()'), 'ExcelJS lazy yükleyicisi bulunmalı.');
assert(viewer.includes('async function sheetJsReady()'), 'SheetJS lazy yükleyicisi bulunmalı.');
assert(viewer.includes('async function docxReady()'), 'Word görüntüleyici lazy yükleyicisi bulunmalı.');
assert(viewer.includes('await sheetJsReady();'), 'Eski Excel/CSV fallback yolu SheetJS yüklemeli.');
console.log('Lazy belge kütüphaneleri V2 smoke testleri başarılı.');
