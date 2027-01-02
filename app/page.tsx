
"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import Cart, { type CartItem } from "./Cart";

type Category = {
  id: string;
  name: string;
  slug: string;
};

type Product = {
  id: string;
  name: string;
  description: string | null;
  category_id: string | null;
  image_url: string | null;
};

type Variant = {
  id: string;
  product_id: string;
  size: string;
  color: string;
  selling_price: number;
  stock_quantity: number;
  image_url: string | null;
};

type ProductWithVariants = Product & {
  variants: Variant[];
};

export default function Home() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<ProductWithVariants[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedVariants, setSelectedVariants] = useState<
    Record<string, string>
  >({});
  const [selectedColors, setSelectedColors] = useState<
    Record<string, string>
  >({});
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadStore() {
    setLoading(true);
    setError("");

    try {
      const [categoriesResult, productsResult, variantsResult] =
        await Promise.all([
          supabase
            .from("categories")
            .select("id, name, slug")
            .eq("is_active", true)
            .order("name"),

          supabase
            .from("products")
            .select("id, name, description, category_id, image_url")
            .eq("is_active", true)
            .order("created_at", { ascending: false }),

          supabase
            .from("product_variants")
            .select(
              "id, product_id, size, color, selling_price, stock_quantity, image_url"
            )
            .eq("is_active", true),
        ]);

      if (categoriesResult.error) {
        throw new Error(
          `خطأ التصنيفات: ${categoriesResult.error.message}`
        );
      }

      if (productsResult.error) {
        throw new Error(
          `خطأ المنتجات: ${productsResult.error.message}`
        );
      }

      if (variantsResult.error) {
        throw new Error(
          `خطأ المقاسات والمخزون: ${variantsResult.error.message}`
        );
      }

      const loadedCategories =
        (categoriesResult.data || []) as Category[];

      const loadedProducts =
        (productsResult.data || []) as Product[];

      const loadedVariants =
        (variantsResult.data || []) as Variant[];

      const formattedProducts: ProductWithVariants[] =
        loadedProducts.map((product) => ({
          ...product,
          variants: loadedVariants.filter(
            (variant) => variant.product_id === product.id
          ),
        }));

      setCategories(loadedCategories);
      const inStock = (p: ProductWithVariants) => p.variants.some((v) => v.stock_quantity > 0);
      setProducts([...formattedProducts].sort((a, b) => Number(inStock(b)) - Number(inStock(a))));
      setSelectedVariants({});
      setSelectedColors({});
    } catch (err) {
      console.error("Store loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "حدث خطأ غير معروف أثناء تحميل المتجر."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStore();
  }, []);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === "all") {
      return products;
    }

    return products.filter(
      (product) => product.category_id === selectedCategory
    );
  }, [products, selectedCategory]);

  function getSelectedColor(product: ProductWithVariants) {
    return (
      selectedColors[product.id] ||
      product.variants.find((v) => v.stock_quantity > 0)?.color ||
      product.variants[0]?.color ||
      ""
    );
  }

  function getAvailableVariant(product: ProductWithVariants) {
    const color = getSelectedColor(product);

    const colorVariants = product.variants.filter(
      (v) => v.color === color
    );

    const selectedId = selectedVariants[product.id];

    const selected = colorVariants.find(
      (v) => v.id === selectedId
    );

    if (selected) return selected;

    return colorVariants.find(
      (v) => v.stock_quantity > 0
    );
  }

  function changeColor(product: ProductWithVariants, direction: number) {
    const colors = Array.from(new Set(product.variants.map(v => v.color)));
    if (colors.length < 2) return;
    const current = getSelectedColor(product);
    const index = colors.indexOf(current);
    const next = (index + direction + colors.length) % colors.length;
    chooseColor(product.id, colors[next]);
  }

  function chooseColor(productId: string, color: string) {
    setSelectedColors((previous) => ({
      ...previous,
      [productId]: color,
    }));

    setSelectedVariants((previous) => ({
      ...previous,
      [productId]: "",
    }));
  }

  function chooseVariant(productId: string, variantId: string) {
    setSelectedVariants((previous) => ({
      ...previous,
      [productId]: variantId,
    }));
  }

  function addToCart(product: ProductWithVariants) {
    const variant = getAvailableVariant(product);

    if (!variant) {
      alert("المنتج غير متاح حاليًا.");
      return;
    }

    if (variant.stock_quantity <= 0) {
      alert("المقاس واللون المحدد غير متاح.");
      return;
    }

    const existing = cart.find((i) => i.variant_id === variant.id);
    if ((existing?.quantity ?? 0) >= variant.stock_quantity) {
      alert("دي كل الكمية المتاحة.");
      return;
    }

    setCart(
      existing
        ? cart.map((i) =>
            i.variant_id === variant.id ? { ...i, quantity: i.quantity + 1 } : i
          )
        : [...cart, {
            variant_id: variant.id,
            name: product.name,
            color: variant.color,
            size: variant.size,
            price: variant.selling_price,
            quantity: 1,
          }]
    );
    alert("اتضافت للسلة ✅");
  }

  return (
    <main className="min-h-screen bg-black text-white">

      <header className="sticky top-0 z-50 border-b border-white/10 bg-black/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <a href="#home" className="text-2xl font-black tracking-[0.2em]">
            GHALLAB<span className="text-gray-500">.</span>
          </a>

          <nav className="hidden items-center gap-8 text-sm text-gray-300 md:flex">
            <a href="#home" className="transition hover:text-white">
              الرئيسية
            </a>
            <a href="#shop" className="transition hover:text-white">
              المتجر
            </a>
            <a href="#about" className="transition hover:text-white">
              عن البراند
            </a>
          </nav>

          <Cart items={cart} setItems={setCart} onOrdered={loadStore} />
        </div>
      </header>

      <section
        id="home"
        className="relative flex min-h-[560px] items-center overflow-hidden border-b border-white/10"
      >
        {products[0]?.image_url && (
          <img src={products[0].image_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-transparent" />

        <div className="relative mx-auto w-full max-w-7xl px-6 py-28">
          <p className="mb-5 text-sm tracking-[0.4em] text-gray-400">
            STREETWEAR / EVERYDAY STYLE
          </p>

          <h1 className="max-w-3xl text-5xl font-black leading-tight md:text-7xl">
            WEAR YOUR
            <br />
            <span className="text-gray-500">IDENTITY.</span>
          </h1>

          <p className="mt-7 max-w-lg text-gray-400">
            اكتشف مجموعتنا من الملابس المصممة لتناسب أسلوب حياتك.
            البساطة في التصميم، والتميز في التفاصيل.
          </p>

          <a
            href="#shop"
            className="mt-9 inline-block bg-white px-8 py-4 text-sm font-bold text-black transition hover:bg-gray-300"
          >
            اكتشف المنتجات
          </a>
        </div>
      </section>

      <section id="shop" className="mx-auto max-w-7xl px-6 py-24">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="mb-3 text-xs tracking-[0.4em] text-gray-500">
              OUR COLLECTION
            </p>

            <h2 className="text-4xl font-black md:text-5xl">
              SHOP NOW.
            </h2>
          </div>

          <p className="text-sm text-gray-500">
            {products.length} PRODUCTS
          </p>
        </div>

        <div className="mb-10 flex flex-wrap gap-3">
          <button
            onClick={() => setSelectedCategory("all")}
            className={`border px-5 py-3 text-sm transition ${
              selectedCategory === "all"
                ? "border-white bg-white text-black"
                : "border-white/20 text-gray-400 hover:border-white"
            }`}
          >
            الكل
          </button>

          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => setSelectedCategory(category.id)}
              className={`border px-5 py-3 text-sm transition ${
                selectedCategory === category.id
                  ? "border-white bg-white text-black"
                  : "border-white/20 text-gray-400 hover:border-white"
              }`}
            >
              {category.name}
            </button>
          ))}
        </div>

        {loading && (
          <div className="py-24 text-center text-gray-400">
            جاري تحميل المنتجات...
          </div>
        )}

        {!loading && error && (
          <div className="border border-red-900 bg-red-950/30 p-6 text-center">
            <p className="text-red-300">{error}</p>

            <button
              onClick={loadStore}
              className="mt-5 border border-white/30 px-6 py-3 text-sm transition hover:bg-white hover:text-black"
            >
              إعادة تحميل المنتجات
            </button>
          </div>
        )}

        {!loading && !error && filteredProducts.length === 0 && (
          <div className="py-24 text-center text-gray-400">
            لا توجد منتجات حاليًا في هذا القسم.
          </div>
        )}

        {!loading && !error && filteredProducts.length > 0 && (
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product) => {
              const selectedColor = getSelectedColor(product);

              const selectedVariant = getAvailableVariant(product);

              const colors = Array.from(
                new Set(product.variants.map((v) => v.color))
              );

              const colorVariants = product.variants.filter(
                (v) => v.color === selectedColor
              );

              const hasStock = product.variants.some(
                (v) => v.stock_quantity > 0
              );

              // سعر ثابت لكل المنتج، بغض النظر عن اللون والمقاس
              const productPrice = product.variants[0]?.selling_price;

              return (
                <article
                  key={product.id}
                  className="group overflow-hidden border border-white/10 bg-[#0b0b0b]"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#171717]">
                    {(product.variants.find(v => v.color === selectedColor)?.image_url || product.image_url) ? (
                      <img
                        src={product.variants.find(v => v.color === selectedColor)?.image_url || product.image_url || ""}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm tracking-widest text-gray-600">
                        GHALLAB STORE
                      </div>
                    )}

                    {colors.length > 1 && (
                      <>
                        <button type="button" onClick={() => changeColor(product, -1)}
                          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/70 px-4 py-3 text-2xl text-white hover:bg-black"
                          aria-label="اللون السابق">‹</button>
                        <button type="button" onClick={() => changeColor(product, 1)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/70 px-4 py-3 text-2xl text-white hover:bg-black"
                          aria-label="اللون التالي">›</button>
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-xs text-white">
                          {selectedColor.replace("لون ", "كود ")}
                        </div>
                      </>
                    )}

                    {!hasStock && (
                      <div className="absolute left-3 top-3 bg-black px-3 py-2 text-xs">
                        نفد المخزون
                      </div>
                    )}
                  </div>

                  <div className="p-5">
                    <h3 className="text-lg font-bold">
                      {product.name}
                    </h3>

                    {product.description && (
                      <p className="mt-2 line-clamp-2 text-sm text-gray-500">
                        {product.description}
                      </p>
                    )}

                    <div className="mt-4">
                      <p className="mb-3 text-xs text-gray-400">
                        اختار اللون
                      </p>

                      <div className="flex flex-wrap gap-2">
                        {colors.map((color) => {
                          const available = product.variants.some(
                            (v) =>
                              v.color === color &&
                              v.stock_quantity > 0
                          );

                          return (
                            <button
                              key={color}
                              type="button"
                              disabled={!available}
                              onClick={() =>
                                chooseColor(product.id, color)
                              }
                              className={`border px-4 py-2 text-xs transition ${
                                selectedColor === color
                                  ? "border-white bg-white text-black"
                                  : "border-white/20 text-gray-400 hover:border-white"
                              } disabled:cursor-not-allowed disabled:opacity-30`}
                            >
                              {color.replace("لون ", "كود ")}
                            </button>
                          );
                        })}
                      </div>

                      <p className="mb-3 mt-5 text-xs text-gray-400">
                        اختار المقاس
                      </p>

                      <div className="flex flex-wrap gap-2">
                        {colorVariants.map((variant) => (
                          <button
                            key={variant.id}
                            type="button"
                            disabled={variant.stock_quantity <= 0}
                            onClick={() =>
                              chooseVariant(product.id, variant.id)
                            }
                            className={`border px-3 py-2 text-xs transition ${
                              selectedVariant?.id === variant.id
                                ? "border-white bg-white text-black"
                                : "border-white/20 text-gray-400 hover:border-white"
                            } disabled:cursor-not-allowed disabled:opacity-30`}
                          >
                            {variant.size}
                            {variant.stock_quantity <= 0
                              ? " (نفد)"
                              : ""}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3">
                      <span className="text-lg font-bold">
                        {productPrice !== undefined
                          ? `${productPrice} EGP`
                          : "غير متاح"}
                      </span>

                      <button
                        type="button"
                        disabled={!hasStock}
                        onClick={() => addToCart(product)}
                        className="bg-white px-4 py-3 text-xs font-bold text-black transition hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        أضف للسلة
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section
        id="about"
        className="border-t border-white/10 bg-[#090909] px-6 py-24"
      >
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-4 text-xs tracking-[0.4em] text-gray-500">
            ABOUT GHALLAB
          </p>

          <h2 className="text-4xl font-black md:text-5xl">
            MORE THAN CLOTHES.
          </h2>

          <p className="mx-auto mt-7 max-w-2xl leading-8 text-gray-400">
            GHALLAB STORE — براند بيهتم بالتفاصيل والجودة،
            وبيقدم ملابس تناسب أسلوبك اليومي.
          </p>
        </div>
      </section>

      <section dir="rtl" className="mx-auto grid max-w-5xl gap-4 px-6 py-16 text-center md:grid-cols-3">
        {["١. اختار اللون والمقاس وضيفه للسلة", "٢. اكتب بياناتك واختار طريقة الدفع", "٣. هنكلمك نأكد الطلب ونشحنه"].map((step) => (
          <div key={step} className="border border-white/10 p-6 text-gray-300">{step}</div>
        ))}
      </section>

      <footer className="border-t border-white/10 px-6 py-8 text-center">
        <p className="text-xs tracking-widest text-gray-500">
          © {new Date().getFullYear()} GHALLAB STORE. ALL RIGHTS RESERVED.
        </p>
      </footer>
    </main>
  );
}