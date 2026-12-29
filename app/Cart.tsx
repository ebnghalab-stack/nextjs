"use client";

import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";

// اكتب هنا رقم فودافون كاش أو إنستاباي اللي الزبون هيحول عليه
const PAY_NUMBER = "";
const METHODS = ["الدفع عند الاستلام", "فودافون كاش", "إنستاباي"];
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

  const count = items.reduce((n, i) => n + i.quantity, 0);
  const total = items.reduce((n, i) => n + i.quantity * i.price, 0);
  const set = (key: string, value: string) => setForm({ ...form, [key]: value });

  async function send(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setSending(true);
    const phone = form.phone.trim().replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    const { data, error } = await supabase.rpc("place_order", {
      p: {
        ...form,
        phone,
        items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
      },
    });
    setSending(false);
    if (error) return setMessage(error.message);
    setItems([]);
    setMessage("✅ طلبك وصل. رقم الطلب: " + String(data).slice(0, 8) + " وهنكلمك للتأكيد.");
    onOrdered();
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="rounded-full border border-white/20 px-4 py-2 text-sm">
        السلة ({count})
      </button>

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
                <span>{item.name} - {item.color} - {item.size} × {item.quantity}</span>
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
                <p className="font-bold">الإجمالي: {total} جنيه (من غير الشحن)</p>
                <input required className={field} placeholder="الاسم"
                  value={form.name} onChange={(e) => set("name", e.target.value)} />
                <input required className={field} placeholder="رقم الموبايل" inputMode="tel"
                  value={form.phone} onChange={(e) => set("phone", e.target.value)} />
                <textarea required minLength={10} className={field} placeholder="العنوان بالتفصيل"
                  value={form.address} onChange={(e) => set("address", e.target.value)} />
                <select className={field} value={form.payment_method}
                  onChange={(e) => set("payment_method", e.target.value)}>
                  {METHODS.map((m) => <option key={m}>{m}</option>)}
                </select>
                {form.payment_method !== METHODS[0] && (
                  <>
                    <p className="text-sm">
                      {PAY_NUMBER ? "حوّل على: " + PAY_NUMBER : "هنبعتلك رقم التحويل لما نكلمك."}
                    </p>
                    <input className={field} placeholder="الرقم أو الحساب اللي حولت منه"
                      value={form.payment_ref} onChange={(e) => set("payment_ref", e.target.value)} />
                  </>
                )}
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
