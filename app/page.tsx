
"use client"; 

import { useState } from "react";

const products = [
  { id: 1, name: "Oversized Black T-Shirt", category: "T-Shirts", price: 450, image: "👕" },
  { id: 2, name: "Premium Black Hoodie", category: "Hoodies", price: 750, image: "🧥" },
  { id: 3, name: "Classic Tracksuit", category: "Tracksuits", price: 950, image: "🏃" },
  { id: 4, name: "Essential Sweatpants", category: "Pants", price: 550, image: "👖" },
];

export default function Home() {
  const [cart, setCart] = useState(0);
  const [category, setCategory] = useState("All");

  const categories = ["All", "T-Shirts", "Hoodies", "Tracksuits", "Pants"];

  const filtered = category === "All"
    ? products
    : products.filter((p) => p.category === category);

  return (
    <main className="min-h-screen bg-white text-black">
      <div className="bg-black text-white text-center py-2 text-xs tracking-widest">
        WELCOME TO GHALLAB STORE — STYLE YOUR WAY
      </div>

      <header className="flex items-center justify-between px-6 md:px-16 py-6 border-b">
        <a href="#" className="text-2xl font-black tracking-tighter">
          GHALLAB<span className="text-gray-400">.</span>
        </a>

        <nav className="hidden md:flex gap-8 text-sm font-medium">
          <a href="#home" className="hover:text-gray-500">HOME</a>
          <a href="#shop" className="hover:text-gray-500">SHOP</a>
          <a href="#about" className="hover:text-gray-500">ABOUT</a>
          <a href="#contact" className="hover:text-gray-500">CONTACT</a>
        </nav>

        <button
          onClick={() => alert(`Your cart has ${cart} items`)}
          className="border border-black px-4 py-2 text-sm font-bold hover:bg-black hover:text-white"
        >
          BAG ({cart})
        </button>
      </header>

      <section id="home" className="bg-black text-white px-6 md:px-16 py-24 md:py-36">
        <div className="max-w-6xl mx-auto">
          <p className="text-gray-400 tracking-[0.4em] text-xs mb-6">
            THE NEW COLLECTION
          </p>
          <h1 className="text-5xl md:text-8xl font-black tracking-tighter leading-none">
            WEAR YOUR
            <br />
            <span className="text-gray-500">IDENTITY.</span>
          </h1>
          <p className="text-gray-400 mt-8 max-w-md leading-7">
            Discover modern essentials. Premium streetwear designed for
            everyday confidence and timeless style.
          </p>
          <a
            href="#shop"
            className="inline-block mt-10 bg-white text-black px-9 py-4 text-sm font-bold tracking-widest hover:bg-gray-300 transition"
          >
            EXPLORE COLLECTION →
          </a>
        </div>
      </section>

      <section id="shop" className="px-6 md:px-16 py-20 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between md:items-end gap-6 mb-10">
          <div>
            <p className="text-gray-400 text-xs tracking-[0.3em] mb-3">
              OUR COLLECTION
            </p>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight">
              FEATURED PRODUCTS
            </h2>
          </div>
          <p className="text-gray-500 text-sm">Designed for your everyday life.</p>
        </div>

        <div className="flex flex-wrap gap-3 mb-10">
          {categories.map((item) => (
            <button
              key={item}
              onClick={() => setCategory(item)}
              className={`px-5 py-2 text-xs font-bold border transition ${
                category === item
                  ? "bg-black text-white border-black"
                  : "border-gray-300 hover:border-black"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 md:gap-8">
          {filtered.map((product) => (
            <article key={product.id} className="group">
              <div className="aspect-[3/4] bg-gray-100 flex items-center justify-center text-7xl md:text-8xl group-hover:bg-gray-200 transition">
                {product.image}
              </div>
              <div className="pt-4">
                <p className="text-gray-400 text-xs mb-2">{product.category}</p>
                <h3 className="font-bold text-sm md:text-base">
                  {product.name}
                </h3>
                <div className="flex items-center justify-between mt-3">
                  <span className="font-black">{product.price} EGP</span>
                  <button
                    onClick={() => setCart((current) => current + 1)}
                    className="text-xs font-bold border-b border-black pb-1 hover:text-gray-500"
                  >
                    ADD +
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="about" className="bg-gray-100 px-6 md:px-16 py-20 text-center">
        <p className="text-gray-400 text-xs tracking-[0.3em] mb-4">
          OUR PHILOSOPHY
        </p>
        <h2 className="text-4xl md:text-6xl font-black tracking-tighter">
          LESS NOISE. MORE STYLE.
        </h2>
        <p className="max-w-xl mx-auto text-gray-500 mt-6 leading-7">
          GHALLAB is built around simplicity, quality and confidence.
          Everyday clothing with a modern identity.
        </p>
      </section>

      <footer id="contact" className="bg-black text-white px-6 md:px-16 py-12">
        <div className="flex flex-col md:flex-row justify-between gap-8">
          <div>
            <h2 className="text-3xl font-black">GHALLAB.</h2>
            <p className="text-gray-400 text-sm mt-3">
              YOUR STYLE. YOUR IDENTITY.
            </p>
          </div>
          <div className="text-sm text-gray-400">
            <p>Contact us</p>
            <p className="mt-3">Instagram: @ghallabofficial</p>
            <p className="mt-2">© 2026 GHALLAB STORE</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
