/* Rol ve yetki editörü: dışarıdan gelen yeniden çizimler (senkron/abonelik) kaydedilmemiş değişikliği ve seçili rolü sıfırlamaz.
   Yönetici rolü admin gibi tam yetkilidir; yalnız kullanıcı istatistikleri (settings.statistics) kapalıdır. */
const fs=require('fs'),assert=require('assert');
const ed=fs.readFileSync('js/core/role-permission-editor.js','utf8'),st=fs.readFileSync('js/modules/settings.js','utf8'),ld=fs.readFileSync('js/app-loader.js','utf8');
assert(ed.includes('let sonRol')&&ed.includes('sonRol=rid'),'Seçili rol hatırlanmalı.');
assert(ed.includes('function korunmali(scope)')&&ed.includes('el.value!==el.dataset.original'),'Kaydedilmemiş değişiklik algılanmalı.');
assert(st.includes("RolePermissionEditor?.korunmali?.(document.getElementById('settingsContent'))"),'Ayarlar yeniden çizimi editörü korumalı.');
assert(ld.includes("if(permissionIsManager())return String(key||'').startsWith('settings.statistics')?'hidden':'edit'"),'Yönetici rolü admin gibi, istatistik hariç.');
assert(st.includes("tab==='statistics'&&window.PermissionService?.isManager?.()"),'Yönetici rolü istatistik sayfasını görmemeli.');
console.log('OK rol-editor-sifirlanma');
assert(st.includes("if(['app','reminders'].includes(tab))return yonetimYetkili();"),'Yönetici rolü Ana Sayfa ve Hatırlatmalar ayarlarını açabilmeli.');
