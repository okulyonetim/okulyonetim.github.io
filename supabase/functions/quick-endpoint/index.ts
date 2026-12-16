/* Koruk Asistan dosya servisi (Supabase Edge Function "quick-endpoint").
 * Bu dosya Supabase panelindeki fonksiyonun kaynağıdır; değişince panelde Edge Functions > quick-endpoint > Code
 * bölümüne yapıştırılıp Deploy edilmelidir (bu depo Supabase'e otomatik yüklemez).
 *
 * Güvenlik: her istek Firebase giriş jetonuyla doğrulanır. Yetki kararı, kullanıcının KENDİ jetonuyla Firestore'a
 * sorulur; böylece firestore.rules tek kaynak olur (kural tekrarı yok):
 *  - dokumanlar/{sahipUid}/...   yükleme yalnız sahibine; okuma/silme sahibine, herkese açık belgelere, yönetici/admin için
 *                                Ek Ders İşlemleri belgelerine ve admine (Firestore oy_dokumanlar kaydı kuralları belirler)
 *  - mesajDosyalari/{konusmaId}/ yalnız konuşma katılımcısı/admin (oy_konusmalar kuralı)
 *  - akademikTakvim/             okuma herkese; yazma/silme yalnız admin
 *  - duyurular/                  okuma herkese; yazma/silme admin, yönetici ya da duyuru düzenleme yetkisi olan rol
 * Bilinmeyen yollar reddedilir. */
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";

const PROJE = "okul-6e302";
const BUCKET = "okul_dosyalar";
const EK_DERS = "Ek Ders İşlemleri";
const FS = `https://firestore.googleapis.com/v1/projects/${PROJE}/databases/(default)/documents`;
const YONETICI = /y[oö]net[iıİ]c[iıİ]|m[uü]d[uü]r/i;
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const cevap = (govde: unknown, durum = 200) =>
  new Response(JSON.stringify(govde), { status: durum, headers: { ...CORS, "Content-Type": "application/json" } });

/* Firestore: kullanıcının kendi jetonuyla okuma (kurallar uygulanır). */
async function fsGet(jeton: string, yol: string) {
  const r = await fetch(`${FS}/${yol}`, { headers: { Authorization: `Bearer ${jeton}` } });
  return r.ok ? await r.json() : null;
}
async function dokumanVarMi(jeton: string, filtreler: [string, string][]) {
  const filters = filtreler.map(([alan, deger]) => ({
    fieldFilter: { field: { fieldPath: alan }, op: "EQUAL", value: { stringValue: deger } },
  }));
  const r = await fetch(`${FS}:runQuery`, {
    method: "POST",
    headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "oy_dokumanlar" }],
        where: filters.length === 1 ? filters[0] : { compositeFilter: { op: "AND", filters } },
        limit: 1,
      },
    }),
  });
  if (!r.ok) return false; // kurallar sorguya izin vermediyse yetki yoktur
  const v = await r.json();
  return Array.isArray(v) && v.some((x) => x.document);
}
async function profil(jeton: string, uid: string) {
  const k = await fsGet(jeton, `oy_kullanicilar/${encodeURIComponent(uid)}`);
  const f = k?.fields || {};
  const p = { admin: f.admin?.booleanValue === true, yonetici: false, duzenler: (_: string) => false };
  const rolId = f.rolId?.stringValue;
  if (rolId) {
    const r = await fsGet(jeton, `oy_roller/${encodeURIComponent(rolId)}`);
    const rf = r?.fields || {};
    p.yonetici = YONETICI.test(rf.ad?.stringValue || rf.rolAdi?.stringValue || "");
    const y = rf.yetkiler?.mapValue?.fields || {};
    p.duzenler = (modul: string) => ["duzenle", "edit"].includes(y[modul]?.stringValue || "");
  }
  return p;
}

type Yol =
  | { tur: "dokuman"; sahip: string; alt: string }
  | { tur: "mesaj"; konusma: string }
  | { tur: "takvim" }
  | { tur: "duyuru" };
function sinifla(yol: string): Yol | null {
  const p = yol.split("/");
  if (p.some((x) => !x)) return null;
  if (p[0] === "dokumanlar" && p.length >= 3) return { tur: "dokuman", sahip: p[1], alt: p[2] };
  if (p[0] === "mesajDosyalari" && p.length >= 3) return { tur: "mesaj", konusma: p[1] };
  if (p[0] === "akademikTakvim" && p.length === 2) return { tur: "takvim" };
  if (p[0] === "duyurular" && p.length === 2) return { tur: "duyuru" };
  return null;
}

async function yetkiVarMi(islem: string, yol: string, y: Yol, jeton: string, uid: string) {
  const yaz = islem === "yukle" || islem === "sil";
  if (y.tur === "dokuman") {
    if (y.sahip === uid) return true;
    if (islem === "yukle") return false; // başkası adına yükleme yok
    if (islem === "oku" && ["profil", "izinler"].includes(y.alt)) return true; // profil fotoğrafı ve izin evrakları (eski davranış)
    if (islem === "oku" && await dokumanVarMi(jeton, [["storagePath", yol], ["gorunurluk", "herkes"]])) return true;
    if (await dokumanVarMi(jeton, [["storagePath", yol], ["kategori", EK_DERS]])) return true; // yalnız admin/yönetici sorguya izin alır
    return await dokumanVarMi(jeton, [["storagePath", yol]]); // yalnız admin sorguya izin alır
  }
  if (y.tur === "mesaj") return (await fsGet(jeton, `oy_konusmalar/${encodeURIComponent(y.konusma)}`)) !== null;
  if (y.tur === "takvim") return !yaz || (await profil(jeton, uid)).admin;
  if (y.tur === "duyuru") {
    if (!yaz) return true;
    const p = await profil(jeton, uid);
    return p.admin || p.yonetici || p.duzenler("duyurular");
  }
  return false;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    const jeton = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { payload } = await jwtVerify(jeton, JWKS, {
      issuer: `https://securetoken.google.com/${PROJE}`,
      audience: PROJE,
    });
    const uid = String(payload.sub || "");
    if (!uid) return cevap({ hata: "yetkisiz" }, 401);

    const { islem, yol } = await req.json();
    if (typeof yol !== "string" || !yol || yol.length > 300 || yol.includes("..") || yol.includes("\\") || yol.startsWith("/") || /[\u0000-\u001f]/.test(yol)) {
      return cevap({ hata: "gecersiz-yol" }, 400);
    }
    if (!["yukle", "oku", "sil"].includes(islem)) return cevap({ hata: "gecersiz-islem" }, 400);
    const sinif = sinifla(yol);
    if (!sinif) return cevap({ hata: "gecersiz-yol" }, 400);
    if (!(await yetkiVarMi(islem, yol, sinif, jeton, uid))) return cevap({ hata: "yetkisiz" }, 403);

    if (islem === "yukle") {
      const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(yol, { upsert: true });
      if (error) return cevap({ hata: error.message }, 500);
      return cevap({ url: data.signedUrl, yol });
    }
    if (islem === "oku") {
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(yol, 31536000);
      if (error) return cevap({ hata: error.message }, 404);
      return cevap({ url: data.signedUrl });
    }
    const { error } = await sb.storage.from(BUCKET).remove([yol]);
    if (error) return cevap({ hata: error.message }, 500);
    return cevap({ tamam: true });
  } catch (e) {
    return cevap({ hata: "yetkisiz", ayrinti: String(e?.message || e) }, 401);
  }
});
