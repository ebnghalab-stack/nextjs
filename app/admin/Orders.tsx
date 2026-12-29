"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type Order = {
  id: string; created_at: string; customer_name: string; phone: string;
  address: string; payment_method: string; payment_ref: string | null;
  total: number; status: "pending" | "approved" | "rejected";
  order_items: { id: string; product_name: string; color: string; size: string; quantity: number; product_variants: { image_url: string | null } | null }[];
};

const STATUS = { pending: "مستني المراجعة", approved: "معتمد ✅", rejected: "مرفوض ❌" };

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(id, product_name, color, size, quantity, product_variants(image_url))")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) return setMessage(error.message);
    setOrders(data as Order[]);
  }

  useEffect(() => { load(); }, []);

  async function review(id: string, approve: boolean) {
    if (!window.confirm(approve ? "اتأكدت من الدفع؟ الكمية هتتخصم." : "ترفض الطلب؟")) return;
    setBusy(true);
    setMessage("");
    const { error } = await supabase.rpc("review_order", { p_order: id, p_approve: approve });
    if (error) setMessage(error.message);
    await load();
    setBusy(false);
  }

  return (
    <section className="mb-6 rounded-2xl bg-white p-6 shadow">
      <div className="mb-4 flex justify-between">
        <h2 className="text-xl font-bold">الطلبات</h2>
        <button type="button" onClick={load} className="text-sm underline">تحديث</button>
      </div>
      {message && <p role="status" className="mb-3 text-red-600">{message}</p>}
      {orders.length === 0 && <p>مفيش طلبات.</p>}
      {orders.map((o) => (
        <article key={o.id} className="mb-3 rounded-xl border p-4 text-sm">
          <p className="font-bold">{o.customer_name} - {o.phone} - {STATUS[o.status]}</p>
          <p>{o.address}</p>
          <p>{o.payment_method}{o.payment_ref ? " - من: " + o.payment_ref : ""}</p>
          {o.order_items.map((i) => (
            <p key={i.id}>{i.product_variants?.image_url && <img src={i.product_variants.image_url} alt="" width={80} className="rounded-lg" />}• {i.product_name} - {i.color} - {i.size} × {i.quantity}</p>
          ))}
          <p className="font-bold">{o.total} جنيه - {new Date(o.created_at).toLocaleString("ar-EG")}</p>
          {o.status === "pending" && (
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} onClick={() => review(o.id, true)}
                className="rounded-lg bg-black px-4 py-2 text-white disabled:opacity-50">اعتماد</button>
              <button type="button" disabled={busy} onClick={() => review(o.id, false)}
                className="rounded-lg border px-4 py-2 text-red-600 disabled:opacity-50">رفض</button>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
