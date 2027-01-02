"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";

// اكتب هنا رقم فودافون كاش أو إنستاباي اللي الزبون هيحول عليه
const PAY_NUMBER = "";
const METHODS = ["إنستاباي", "محفظة كاش"];
const field = "w-full rounded-lg border border-gray-300 p-3 text-black";

export type CartItem = {
  variant_id: string;
  name: string;
  color: string;
  size: string;
  price: number;
  quantity: number;
};

export default function Cart({ items, setItems, onOrdered }: {
  items: CartItem[];
  setItems: (items: CartItem[]) => void;
  onOrdered: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "", phone: "", address: "", payment_method: METHODS[0], payment_ref: "",
  });
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");

  const [shop, setShop] = useState({ shipping: 0, whatsapp: "", pay_number: "" });
  const [ready, setReady] = useState(false);
  const [rates, setRates] = useState<{ name: string; price: number }[]>([]);
  const [gov, setGov] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const fee = Number(rates.find((r) => r.name === gov)?.price ?? 0);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("ghallab-cart") || "[]");
      if (Array.isArray(saved) && saved.length) setItems(saved);
    } catch {}
    setReady(true);
    supabase.from("store_settings").select("shipping, whatsapp, pay_number").single()
      .then(({ data }) => { if (data) setShop(data); });
    supabase.from("shipping_rates").select("name, price").order("name")
      .then(({ data }) => { if (data) setRates(data); });
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem("ghallab-cart", JSON.stringify(items)); } catch {}
  }, [items, ready]);

  const count = items.reduce((n, i) => n + i.quantity, 0);
  const total = items.reduce((n, i) => n + i.quantity * i.price, 0);
  const set = (key: string, value: string) => setForm({ ...form, [key]: value });

  async function send(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    if (!proof) return setMessage("ارفع صورة التحويل");
    setSending(true);
    const path = crypto.randomUUID() + "." + (proof.name.split(".").pop() || "jpg");
    const upload = await supabase.storage.from("payment-proofs").upload(path, proof);
    if (upload.error) {
      setSending(false);
      return setMessage("رفع الصورة فشل، جرّب صورة أصغر من 5 ميجا");
    }
    const phone = form.phone.trim().replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    const { data, error } = await supabase.rpc("place_order", {
      p: {
        ...form,
        phone,
        address: gov + " - " + form.address.trim(),
        payment_ref: path,
        items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
      },
    });
    setSending(false);
    if (error) return setMessage(error.message);
    setItems([]);
    setMessage("✅ طلبك وصل. رقم الطلب: " + String(data).slice(0, 8) + " وهيتأكد بعد مراجعة التحويل.");
    onOrdered();
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="rounded-full border border-white/20 px-4 py-2 text-sm">
        السلة ({count})
      </button>

      {ready && shop.whatsapp && createPortal(
        <a href={"https://wa.me/" + shop.whatsapp} target="_blank" rel="noreferrer"
          className="fixed bottom-5 left-5 z-[90] rounded-full bg-green-600 px-5 py-3 font-bold text-white shadow-lg">
          واتساب
        </a>,
        document.body
      )}

      {open && createPortal(
        <div dir="rtl" className="fixed inset-0 z-[100] overflow-y-auto bg-black/80 p-4">
          <div className="mx-auto max-w-md rounded-2xl bg-white p-5 text-black">
            <div className="mb-4 flex justify-between">
              <h2 className="text-xl font-bold">سلة المشتريات</h2>
              <button type="button" onClick={() => setOpen(false)}>إغلاق ✕</button>
            </div>

            {message && <p role="status" className="mb-3 rounded-lg bg-gray-100 p-3">{message}</p>}
            {items.length === 0 && <p>السلة فاضية.</p>}

            {items.map((item) => (
              <div key={item.variant_id} className="flex justify-between border-b py-2 text-sm">
                <span>{item.name} - {item.color.replace("لون ", "كود ")} - {item.size} × {item.quantity}</span>
                <span>
                  {item.price * item.quantity} ج{" "}
                  <button type="button" className="text-red-600"
                    onClick={() => setItems(items.filter((i) => i.variant_id !== item.variant_id))}>
                    حذف
                  </button>
                </span>
              </div>
            ))}

            {items.length > 0 && (
              <form onSubmit={send} className="mt-4 space-y-3">
                <p className="font-bold">{gov ? "المنتجات: " + total + " + الشحن: " + fee + " = " + (total + fee) + " جنيه" : "المنتجات: " + total + " جنيه (اختار المحافظة)"}</p>
                <input required className={field} placeholder="الاسم"
                  value={form.name} onChange={(e) => set("name", e.target.value)} />
                <input required className={field} placeholder="رقم الموبايل" inputMode="tel"
                  value={form.phone} onChange={(e) => set("phone", e.target.value)} />
                <select required className={field} value={gov} onChange={(e) => setGov(e.target.value)}>
                  <option value="">اختار المحافظة</option>
                  {rates.map((r) => <option key={r.name} value={r.name}>{r.name} - شحن {r.price} ج</option>)}
                </select>
                <textarea required minLength={10} className={field} placeholder="العنوان بالتفصيل"
                  value={form.address} onChange={(e) => set("address", e.target.value)} />
                <select className={field} value={form.payment_method}
                  onChange={(e) => set("payment_method", e.target.value)}>
                  {METHODS.map((m) => <option key={m}>{m}</option>)}
                </select>
                <div className="rounded-lg bg-yellow-50 p-3 text-sm">
                  <p className="font-bold whitespace-pre-line">حوّل الشحن ({fee} جنيه) على: {shop.pay_number || PAY_NUMBER || "كلمنا على واتساب"}</p>
                  <p>باقي المبلغ تدفعه عند الاستلام. الطلب بيتأكد بعد مراجعة التحويل.</p>
                  <label className="mt-2 block font-bold">صورة التحويل
                    <input required type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block w-full cursor-pointer rounded-lg border-2 border-dashed border-black bg-white p-3 text-sm file:ml-3 file:rounded-lg file:border-0 file:bg-black file:px-4 file:py-3 file:font-bold file:text-white"
                      onChange={(e) => setProof(e.target.files?.[0] ?? null)} />
                  </label>
                </div>
                <button disabled={sending}
                  className="w-full rounded-lg bg-black p-4 font-bold text-white disabled:opacity-50">
                  {sending ? "جاري الإرسال..." : "تأكيد الطلب"}
                </button>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
