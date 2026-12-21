const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const core = fs.readFileSync('js/modules/kulup-core.js', 'utf8');
const win = {}; win.window = win;
vm.runInContext(core, vm.createContext({ window: win, console }));
const K = win.KulupCore;
const kulup = fs.readFileSync('js/modules/kulup.js', 'utf8');
const dosya = fs.readFileSync('js/modules/kulup-dosya.js', 'utf8');

function xmlAl(yol) {
  return execFileSync('python3', ['-c', "import sys,zipfile;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read('word/document.xml'))", yol], { maxBuffer: 1 << 28 }).toString('utf8');
}
const metin = x => x.replace(/<[^>]+>/g, '');

test('müdür onay bölümü tüm kulüp aylık raporlarından kaldırılır, danışman imzası kalır', () => {
  for (const k of fs.readdirSync('assets/kulup')) {
    const yol = `assets/kulup/${k}/aylik-rapor.docx`;
    if (!fs.existsSync(yol)) continue;
    const xml = xmlAl(yol), son = K.onaySil(xml);
    assert.ok(xml.includes('UYGUNDUR'), k);
    assert.ok(!son.includes('UYGUNDUR'), k);
    assert.ok(!metin(son).includes('Okul Müdürü'), k);
    assert.equal(son.split('Danışman Öğretmen').length, xml.split('Danışman Öğretmen').length, k + ' danışman imzası korunmalı');
    assert.equal((son.match(/<w:tbl>/g) || []).length <= (xml.match(/<w:tbl>/g) || []).length, true);
  }
});

test('aylık rapor: onay yalnız tercih açıksa eklenir; üye seçici ve tercih kutusu bağlı', () => {
  assert.match(dosya, /al\('mudurOnay'\)!=='1'/);
  assert.match(dosya, /k\.onaySil\(xml\)/);
  assert.match(kulup, /data-klp-onay/);
  assert.match(kulup, /data-klp-uye=/);
  assert.match(kulup, /ogrenciKulupGuncelle\(id,secili\?S\.kulupId:''/);
});
