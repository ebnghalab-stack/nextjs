// التشغيل: node --env-file=.env.local bot.mjs
import { createClient } from "@supabase/supabase-js";

const OWNER_ID = 7045009200;
const SIZES = ["M", "L", "XL", "XXL", "XXXL"];
const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
let addingTo = null;
let pendingColor = null;

async function tg(method, body = {}) {
  const res = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.description);
  return data.result;
}

const must = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};
const reply = (msg, text) =>
  tg("sendMessage", { chat_id: msg.chat.id, text, reply_parameters: { message_id: msg.message_id } });
const countOf = (sizes, size) => sizes.filter((s) => s === size).length;

function readSizes(caption = "") {
  const words = caption.toUpperCase().match(/[A-Z0-9]+/g) ?? [];
  return words
    .map((w) => (w === "2XL" ? "XXL" : w === "3XL" ? "XXXL" : w))
    .filter((w) => SIZES.includes(w));
}

const findPost = async (chatId, messageId) =>
  must(await db.from("telegram_posts").select("product_id")
    .eq("chat_id", chatId).eq("message_id", messageId).maybeSingle());

async function syncSizes(productId, messageId, sizes) {
  for (const size of SIZES) {
    must(await db.from("product_variants")
      .update({ stock_quantity: countOf(sizes, size) })
      .eq("product_id", productId).eq("color", `لون ${messageId}`).eq("size", size));
  }
}

async function uploadPhoto(fileId) {
  const file = await tg("getFile", { file_id: fileId });
  const res = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${file.file_path}`);
  if (!res.ok) throw new Error("تحميل الصورة فشل");
  const path = `${crypto.randomUUID()}.jpg`;
  const bucket = db.storage.from("product-images");
  must(await bucket.upload(path, await res.arrayBuffer(), { contentType: "image/jpeg" }));
  return bucket.getPublicUrl(path).data.publicUrl;
}

async function addVariants(productId, messageId, image, sizes, price, cost, colorName) {
  const rows = must(await db.from("product_variants").insert(
    SIZES.map((size) => ({
      product_id: productId,
      size,
      color: `لون ${messageId}`,
      color_name: colorName,
      image_url: image,
      selling_price: price,
      stock_quantity: countOf(sizes, size),
    }))
  ).select("id"));

  must(await db.from("variant_costs")
    .insert(rows.map((v) => ({ variant_id: v.id, purchase_price: cost }))));
}

async function addColor(msg, productId, chatId, messageId, sizes, colorName) {
  const product = must(await db.from("products")
    .select("name, selling_price").eq("id", productId).single());

  const first = must(await db.from("product_variants")
    .select("id").eq("product_id", productId).limit(1).single());

  const cost = must(await db.from("variant_costs")
    .select("purchase_price").eq("variant_id", first.id).maybeSingle());

  const image = await uploadPhoto(msg.photo.at(-1).file_id);

  await addVariants(
    productId, messageId, image, sizes,
    product.selling_price ?? 0,
    cost?.purchase_price ?? 0,
    colorName
  );

  must(await db.from("telegram_posts")
    .insert({ chat_id: chatId, message_id: messageId, product_id: productId }));

  await reply(msg, `اتضاف لون ${colorName} على ${product.name} ✅`);
}

async function savePendingColor(colorName) {
  const pending = pendingColor;
  pendingColor = null;

  if (pending.mode === "add") {
    return addColor(
      pending.msg,
      pending.productId,
      pending.chatId,
      pending.messageId,
      pending.sizes,
      colorName
    );
  }

  const msg = pending.msg;
  const image = await uploadPhoto(msg.photo.at(-1).file_id);

  const category = must(await db.from("categories")
    .select("id")
    .eq(
      "slug",
      pending.chat.title.includes("بنطلون")
        ? "pants"
        : /توب|top/i.test(pending.chat.title)
          ? "tops"
          : "tracksuits"
    )
    .single());

  const product = must(await db.from("products").insert({
    name: `${pending.chat.title.includes("بنطلون") ? "بنطلون" : /توب|top/i.test(pending.chat.title) ? "توب" : "ترنج"} ${pending.messageId}`,
    slug: `tg-${Math.abs(pending.chatId)}-${pending.messageId}`,
    category_id: category.id,
    image_url: image,
    is_active: false,
  }).select("id").single());

  await addVariants(
    product.id,
    pending.messageId,
    image,
    pending.sizes,
    0,
    0,
    colorName
  );

  must(await db.from("telegram_posts").insert({
    chat_id: pending.chatId,
    message_id: pending.messageId,
    product_id: product.id
  }));

  await reply(
    msg,
    `اتضاف مخفي ✅\nاللون: ${colorName}\nرد على الرسالة دي: سعر_البيع سعر_الشرا الاسم\nكود: ${product.id}`
  );
}

async function importPost(msg) {
  const { chat, message_id } = msg.forward_origin;
  const sizes = readSizes(msg.caption);
  const old = await findPost(chat.id, message_id);

  if (old && (!addingTo || old.product_id === addingTo)) {
    await syncSizes(old.product_id, message_id, sizes);
    return reply(msg, `البوست متسجل قبل كده، حدثت المقاسات.\nكود: ${old.product_id}`);
  }

  if (old) {
    const other = must(await db.from("products")
      .select("is_active").eq("id", old.product_id).single());

    if (other.is_active) {
      return reply(msg, "البوست ده ظاهر كمنتج تاني، فمنقلتوش.");
    }
  }

  if (!sizes.length) {
    return reply(msg, "ملقتش مقاسات تحت الصورة.");
  }

  if (old) {
    must(await db.from("products").delete().eq("id", old.product_id));
  }

  pendingColor = {
    mode: addingTo ? "add" : "new",
    msg,
    productId: addingTo,
    chat,
    chatId: chat.id,
    messageId: message_id,
    sizes,
  };

  await reply(msg, "الصورة وصلت ✅\nاكتب اسم اللون، مثال: أسود أو كحلي.");
}

async function setPrice(msg, productId) {
  const text = msg.text.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const match = text.trim().match(/^(\d+)\s+(\d+)\s*(.*)$/);
  if (!match || Number(match[1]) <= 0) return reply(msg, "اكتب كده: 650 400 ترنج كلاسيك");
  const [, price, cost, name] = match;
  const rows = must(await db.from("product_variants")
    .update({ selling_price: Number(price) }).eq("product_id", productId).select("id"));
  must(await db.from("variant_costs")
    .upsert(rows.map((v) => ({ variant_id: v.id, purchase_price: Number(cost) }))));
  must(await db.from("products")
    .update({ selling_price: Number(price), is_active: true, ...(name && { name }) })
    .eq("id", productId));
  await reply(msg, "ظهر في الموقع ✅");
}

async function syncOrders() {
  const orders = must(await db.from("orders")
    .select("id, order_items(variant_id)")
    .eq("status", "approved").eq("telegram_synced", false));
  for (const order of orders) {
    try {
      const ids = order.order_items.map((i) => i.variant_id).filter(Boolean);
      const sold = must(await db.from("product_variants").select("product_id, color").in("id", ids));
      const unique = new Map(sold.map((v) => [`${v.product_id}|${v.color}`, v]));
      for (const { product_id, color } of unique.values()) {
        const messageId = Number(color.replace("لون ", ""));
        if (!messageId) continue;
        const post = must(await db.from("telegram_posts").select("chat_id")
          .eq("product_id", product_id).eq("message_id", messageId).maybeSingle());
        if (!post) continue;
        const rows = must(await db.from("product_variants").select("size, stock_quantity")
          .eq("product_id", product_id).eq("color", color));
        const caption = SIZES.flatMap((size) =>
          Array(rows.find((r) => r.size === size)?.stock_quantity ?? 0).fill(size)
        ).join(" . ") || "خلص";
        await tg("editMessageCaption", { chat_id: post.chat_id, message_id: messageId, caption })
          .catch((err) => { if (!err.message.includes("not modified")) throw err; });
        console.log("اتعدل بوست القناة", messageId, caption);
      }
      must(await db.from("orders").update({ telegram_synced: true }).eq("id", order.id));
    } catch (err) {
      console.error("تحديث القناة فشل:", err.message);
    }
  }
}

async function notifyOrders() {
  const orders = must(await db.from("orders")
    .select("id, customer_name, phone, total, payment_method").eq("notified", false));
  for (const o of orders) {
    await tg("sendMessage", {
      chat_id: OWNER_ID,
      text: "🛒 طلب جديد\n" + [o.customer_name, o.phone, o.total + " جنيه", o.payment_method].join("\n"),
    });
    must(await db.from("orders").update({ notified: true }).eq("id", o.id));
  }
}

async function handle(update) {
  const edited = update.edited_channel_post;

  if (edited) {
    const post = await findPost(edited.chat.id, edited.message_id);
    if (!post) return;

    await syncSizes(post.product_id, edited.message_id, readSizes(edited.caption));
    return console.log("اتحدث البوست", edited.message_id);
  }

  const msg = update.message;
  if (!msg || msg.from?.id !== OWNER_ID || msg.chat.type !== "private") return;

  try {
    if (pendingColor) {
      if (!msg.text?.trim()) {
        return await reply(msg, "مستني اسم اللون كتابةً، مثال: أسود.");
      }

      const colorName = msg.text.trim();

      if (colorName.length > 40) {
        return await reply(msg, "اسم اللون طويل. اكتب اسمًا أقصر.");
      }

      await savePendingColor(colorName);
      return;
    }

    if (msg.photo && msg.forward_origin?.type === "channel") {
      return await importPost(msg);
    }

    const code = msg.reply_to_message?.text?.match(/كود: ([0-9a-f-]{36})/);
    const text = msg.text?.trim() ?? "";

    if (text === "خلاص") {
      addingTo = null;
      return await reply(msg, "تمام، الـ Forward الجاي هيبقى ترنج جديد.");
    }

    if (code && /^[اأ]لوان$/.test(text)) {
      addingTo = code[1];
      return await reply(msg, "ابعت Forward لصورة اللون الجديد، وبعدها اكتب اسمه.");
    }

    if (code && text) {
      return await setPrice(msg, code[1]);
    }

    await reply(msg, "ابعتلي Forward لبوست فيه صورة من القناة.");
  } catch (err) {
    console.error(err.message);
    await reply(msg, "حصل خطأ: " + err.message);
  }
}

console.log("البوت شغال...");
let offset = 0;
while (true) {
  try {
    const updates = await tg("getUpdates", {
      offset, timeout: 30, allowed_updates: ["message", "edited_channel_post"],
    });
    for (const update of updates) {
      offset = update.update_id + 1;
      await handle(update).catch((err) => console.error(err.message));
    }
    await syncOrders();
    await notifyOrders();
  } catch (err) {
    console.error(err.message);
    await new Promise((r) => setTimeout(r, 3000));
  }
}