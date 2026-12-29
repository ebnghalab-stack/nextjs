"use client";

import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import Orders from "./Orders";

const sizes = ["M", "L", "XL", "XXL", "XXXL"];
const field = "w-full border rounded-lg p-3 bg-white";
const button = "w-full bg-black text-white rounded-xl p-4 font-bold disabled:opacity-50";

type Color = {
  id: string;
  name: string;
  image: File | null;
  quantities: Record<string, number>;
};

type Category = { id: string; name: string };

const newColor = (): Color => ({
  id: crypto.randomUUID(),
  name: "",
  image: null,
  quantities: Object.fromEntries(sizes.map((s) => [s, 0])),
});

export default function AdminPage() {
  const [status, setStatus] = useState<"loading" | "out" | "denied" | "owner">("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [colors, setColors] = useState<Color[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function checkAccess() {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return setStatus("out");

    const { data: admin, error } = await supabase
      .from("store_admins")
      .select("role")
      .eq("user_id", auth.user.id)
      .eq("role", "owner")
      .limit(1);
    if (error) setMessage(error.message);
    if (!admin?.length) return setStatus("denied");

    const { data } = await supabase.from("categories").select("id, name").order("name");
    setCategories(data ?? []);
    setCategoryId(data?.[0]?.id ?? "");
    setStatus("owner");
  }

  useEffect(() => {
    setColors([newColor()]);
    checkAccess();
  }, []);

  async function login(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return setMessage("الدخول فشل: " + error.message);
    await checkAccess();
  }

  async function logout() {
    await supabase.auth.signOut();
    setStatus("out");
  }

  function updateColor(id: string, changes: Partial<Color>) {
    setColors((old) => old.map((c) => (c.id === id ? { ...c, ...changes } : c)));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setMessage("");

    const names = colors.map((c) => c.name.trim());
    if (!name.trim() || !categoryId) return setMessage("اكتب اسم المنتج واختار التصنيف");
    if (Number(price) <= 0 || cost === "" || Number(cost) < 0)
      return setMessage("راجع سعر البيع وسعر الشرا");
    if (names.some((n) => !n)) return setMessage("اكتب اسم كل لون");
    if (new Set(names).size !== names.length) return setMessage("فيه لون متكرر");

    setSaving(true);
    const uploaded: string[] = [];
    try {
      const payloadColors = [];
      for (const color of colors) {
        let imageUrl: string | null = null;
        if (color.image) {
          const ext = color.image.name.split(".").pop()?.toLowerCase() || "jpg";
          const path = `${crypto.randomUUID()}.${ext}`;
          const bucket = supabase.storage.from("product-images");
          const { error } = await bucket.upload(path, color.image);
          if (error) throw error;
          uploaded.push(path);
          imageUrl = bucket.getPublicUrl(path).data.publicUrl;
        }
        payloadColors.push({
          name: color.name.trim(),
          image_url: imageUrl,
          quantities: color.quantities,
        });
      }

      const { error } = await supabase.rpc("create_product", {
        p: {
          name: name.trim(),
          category_id: categoryId,
          selling_price: Number(price),
          purchase_price: Number(cost),
          colors: payloadColors,
        },
      });
      if (error) throw error;

      setName("");
      setPrice("");
      setCost("");
      setColors([newColor()]);
      setMessage("✅ المنتج اتحفظ");
    } catch (err) {
      if (uploaded.length) await supabase.storage.from("product-images").remove(uploaded);
      setMessage("الحفظ فشل: " + (err as { message: string }).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-gray-100 p-5 text-gray-900">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-3xl font-bold mb-2">Ghallab Store</h1>
        <p className="text-gray-600 mb-8">لوحة إدارة المنتجات والمخزون</p>

        {message && (
          <p role="status" className="mb-4 rounded-lg border bg-white p-4">{message}</p>
        )}

        {status === "loading" && <p>جاري التحميل...</p>}

        {status === "out" && (
          <form onSubmit={login} className="bg-white rounded-2xl p-6 shadow space-y-4">
            <input type="email" required dir="ltr" value={email} placeholder="Email"
              onChange={(e) => setEmail(e.target.value)} className={field} />
            <input type="password" required dir="ltr" value={password} placeholder="Password"
              onChange={(e) => setPassword(e.target.value)} className={field} />
            <button className={button}>تسجيل الدخول</button>
          </form>
        )}

        {status === "denied" && (
          <div className="space-y-4">
            <p>الحساب ده مش متسجل كصاحب المتجر.</p>
            <button onClick={logout} className={button}>تسجيل الخروج</button>
          </div>
        )}

        {status === "owner" && <Orders />}

        {status === "owner" && (
          <form onSubmit={save} className="bg-white rounded-2xl p-6 shadow space-y-5">
            <div className="flex justify-between">
              <h2 className="text-xl font-bold">إضافة منتج جديد</h2>
              <button type="button" onClick={logout} className="text-sm underline">خروج</button>
            </div>

            <label className="block">اسم المنتج
              <input value={name} onChange={(e) => setName(e.target.value)} className={field} />
            </label>
            <label className="block">التصنيف
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={field}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label>سعر البيع
                <input type="number" min="1" step="any" value={price}
                  onChange={(e) => setPrice(e.target.value)} className={field} />
              </label>
              <label>سعر الشرا
                <input type="number" min="0" step="any" value={cost}
                  onChange={(e) => setCost(e.target.value)} className={field} />
              </label>
            </div>

            {colors.map((color) => (
              <fieldset key={color.id} className="border rounded-xl p-4 space-y-3">
                <input value={color.name} placeholder="اسم اللون: أسود، كحلي..."
                  onChange={(e) => updateColor(color.id, { name: e.target.value })} className={field} />
                <input type="file" accept="image/jpeg,image/png,image/webp" className="w-full"
                  onChange={(e) => updateColor(color.id, { image: e.target.files?.[0] ?? null })} />
                <div className="grid grid-cols-5 gap-2">
                  {sizes.map((size) => (
                    <label key={size} className="text-sm font-bold">{size}
                      <input type="number" min="0" step="1" value={color.quantities[size]}
                        onChange={(e) => updateColor(color.id, {
                          quantities: {
                            ...color.quantities,
                            [size]: Math.max(0, Math.floor(Number(e.target.value))),
                          },
                        })}
                        className="w-full border rounded-lg p-2" />
                    </label>
                  ))}
                </div>
                {colors.length > 1 && (
                  <button type="button" className="text-red-600 text-sm"
                    onClick={() => setColors((old) => old.filter((c) => c.id !== color.id))}>
                    حذف اللون ده
                  </button>
                )}
              </fieldset>
            ))}

            <button type="button" className="border rounded-lg px-4 py-2"
              onClick={() => setColors((old) => [...old, newColor()])}>
              + إضافة لون
            </button>

            <button disabled={saving} className={button}>
              {saving ? "جاري الحفظ..." : "حفظ المنتج"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}