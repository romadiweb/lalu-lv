import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import ts from "typescript";

function loadModule(path) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  const exports = {};
  runInNewContext(outputText, { exports });
  return exports;
}
const { groupShopProducts } = loadModule("../lib/product-options.ts");
const { normalizeCheckoutItems, makeOrderItem } = loadModule("../lib/checkout-items.ts");
const source = JSON.parse(readFileSync(new URL("../data/content-updates/2026-11.json", import.meta.url), "utf8"));
const products = source.products.map((product, index) => ({
  ...product,
  id: `product-${index}`,
  currency: "EUR",
  stock_status: "in_stock",
  colors: [],
  categorySlugs: [product.category],
  image: product.images[0],
}));

const teething = JSON.parse(readFileSync(new URL("../data/content-updates/2026-11-teething.json", import.meta.url), "utf8"));
const teethingProducts = teething.products.map((product, index) => ({
  ...product, id: `teething-${index}`, currency: "EUR", colors: [],
  categorySlugs: [product.category], image: product.images[0],
}));

const toyUpdate = JSON.parse(readFileSync(new URL("../data/content-updates/2026-11-toys.json", import.meta.url), "utf8"));
const toyProducts = toyUpdate.products.map((product, index) => ({
  ...product, id: `toy-${index}`, currency: "EUR", colors: [], categorySlugs: [product.category], image: product.images[0],
}));

const rattleUpdate = JSON.parse(readFileSync(new URL("../data/content-updates/2026-11-rattles.json", import.meta.url), "utf8"));
const rattleProducts = rattleUpdate.products.map((product, index) => ({
  ...product, id: `rattle-${index}`, currency: "EUR", categorySlugs: [product.category], image: product.images[0],
}));

const thirdUpdate = JSON.parse(readFileSync(new URL("../data/content-updates/2026-11-rattles-3.json", import.meta.url), "utf8"));
const thirdProducts = thirdUpdate.products.map((product, index) => ({
  ...product, id: `third-${index}`, currency: "EUR", categorySlugs: [product.category], image: product.images[0],
}));

test("the third brief preserves all 29 photographed listings, existing URLs and complete local galleries", () => {
  const groups = groupShopProducts(thirdProducts);
  assert.equal(groups.length, 29);
  assert.equal(groups.flatMap(p => p.options).length, 73);
  assert.equal(new Set(thirdUpdate.families.map(f => f.document_image)).size, 29);
  for (const family of thirdUpdate.families) {
    const product = groups.find(p => p.slug === family.slug);
    assert.ok(product);
    assert.equal(product.name, family.name);
    assert.equal(product.options.length, family.choices);
    assert.ok(product.aliases.includes(family.slug));
    assert.equal(product.price_cents, family.base_price_cents);
    assert.deepEqual(Array.from(product.colors), family.colors);
    assert.ok(product.images.every(i => i.url.startsWith("/images/rattle-products-3/")));
    assert.doesNotMatch(product.description, /Garums pelei|Garums aptuveni\s*(?:cm\.|$)/);
    if (!family.has_document_size) assert.doesNotMatch(product.description, /(?:garums|Garums).*cm\./);
  }
});

test("every mouse/cat listing offers the animal and two individually priced numbered rings", () => {
  const groups = groupShopProducts(thirdProducts);
  const partFamilies = thirdUpdate.families.filter(f => f.parts.length);
  assert.equal(partFamilies.length, 15);
  for (const family of partFamilies) {
    const product = groups.find(p => p.slug === family.slug);
    assert.deepEqual(Array.from(product.options.map(o => o.pack)), family.parts);
    assert.deepEqual(Array.from(product.options.map(o => o.price_cents)), [1000,800,800]);
    assert.ok(product.options.every(o => !o.giftBox));
    assert.equal(product.options[0].slug, family.slug);
    const selected = thirdProducts.find(p => p.slug === product.options[2].slug);
    const order = makeOrderItem({...selected,shop_product_colors:selected.colors.map(name => ({shop_colors:{name}}))}, {id:selected.id,color:"Kā attēlā",quantity:2});
    assert.equal(order.unit_price_cents, 800);
    assert.equal(order.line_total_cents, 1600);
    assert.match(order.product_name, /Grabulis Nr\. 2/);
  }
});

test("the third brief retains exact packaging prices, unique toys and restricted elephant colors", () => {
  const groups = groupShopProducts(thirdProducts);
  for (const family of thirdUpdate.families.filter(f => !f.parts.length)) {
    const product = groups.find(p => p.slug === family.slug);
    assert.equal(product.options.find(o => !o.giftBox).price_cents, family.base_price_cents);
    assert.equal(product.options.find(o => o.giftBox).price_cents, family.base_price_cents + 300);
    if (family.quantity === 1) {
      assert.match(product.description, /Pieejams 1 gab\./);
      assert.ok(product.is_limited_stock);
      assert.equal(product.colors.length, 0);
    }
    if (family.document_image >= 27) {
      assert.deepEqual(Array.from(product.colors), ["Kā attēlā","Rozā","Zila","Zaļa","Pelēka","Dzeltena"]);
      assert.match(product.description, /Pieejami 5 gab\./);
      assert.equal(product.price_cents, 1200);
    }
  }
  const archive = JSON.parse(readFileSync(new URL("../data/content-updates/2026-11-rattles-3-source.json", import.meta.url), "utf8"));
  for (const [slug, sourceId] of [["sunitis-poga-apskavienu-sunitis","3673770"],["sunitis-piko-piedzivojumu-mekletajs","3673769"],["sunitis-ciepa-jautribas-kamolins","3673765"]]) {
    assert.equal(groups.find(p => p.slug === slug).images[0].url, archive.products.find(p => p.external_id === sourceId).images[0].url);
  }
});

test("every illustrated rattle section retains a separate listing and the complete shared palette", () => {
  const groups = groupShopProducts(rattleProducts);
  assert.equal(groups.length, 21);
  assert.equal(groups.flatMap(p => p.options).length, 56);
  assert.equal(new Set(rattleUpdate.families.map(f => f.document_image)).size, 21);
  assert.equal(rattleUpdate.palette.length, 21);
  assert.equal(rattleUpdate.palette[0], "Kā attēlā");
  for (const family of rattleUpdate.families) {
    const product = groups.find(p => p.slug === family.slug);
    assert.ok(product);
    assert.equal(product.name, family.name);
    assert.equal(product.price_cents, family.base_price_cents);
    assert.equal(product.options.length, family.choices);
    assert.deepEqual(Array.from(product.colors), rattleUpdate.palette);
    assert.ok(product.images.every(i => i.url.startsWith("/images/rattle-products/")));
    for (const option of product.options) {
      const opposite = product.options.find(o => o.pack === option.pack && o.giftBox !== option.giftBox);
      assert.ok(opposite);
      assert.equal(Math.abs(option.price_cents - opposite.price_cents), 300);
    }
    if (family.quantity) assert.match(product.description, new RegExp(`Pieejami ${family.quantity} gab\\.`));
    else assert.doesNotMatch(product.description, /Pieejami \d+ gab\./);
  }
});

test("numbered worms and rainbow-rabbit sizes keep their exact choices and prices", () => {
  const groups = groupShopProducts(rattleProducts);
  for (const [slug, numbers] of [["grabulis-tarpins-nr-4-7", [4,5,6,7]], ["grabulis-tarpins-nr-4-6", [4,5,6]], ["grabulis-tarpins-nr-9-10", [9,10]]]) {
    const group = groups.find(p => p.slug === slug);
    assert.deepEqual(Array.from(new Set(group.options.map(o => o.pack))), numbers.map(n => `Nr. ${n}`));
    assert.ok(group.options.every(o => o.price_cents === (o.giftBox ? 1300 : 1000)));
  }
  const rabbit = groups.find(p => p.slug === "grabulis-varaviksne-zakis");
  assert.equal(rabbit.options.find(o => o.pack === "Lielais grabulis" && !o.giftBox).price_cents, 1200);
  assert.equal(rabbit.options.find(o => o.pack === "Lielais grabulis" && o.giftBox).price_cents, 1500);
  assert.equal(rabbit.options.find(o => o.pack === "Mazais grabulis" && !o.giftBox).price_cents, 1100);
  assert.equal(rabbit.options.find(o => o.pack === "Mazais grabulis" && o.giftBox).price_cents, 1400);
  assert.ok(groups.find(p => p.slug === "grabulis-pelite-katina").is_top_product);
});

test("rattle checkout preserves the chosen color and variant and charges the database price", () => {
  const selected = rattleProducts.find(p => p.slug === "grabulis-tarpins-nr-4-7-opcija-komplekts-3-davanu-kastite");
  const product = { ...selected, shop_product_colors: selected.colors.map(name => ({shop_colors:{name}})) };
  const item = makeOrderItem(product, { id:product.id, color:"Mints", quantity:2, price_cents:1 });
  assert.equal(item.unit_price_cents, 1300);
  assert.equal(item.line_total_cents, 2600);
  assert.match(item.product_name, /Nr\. 6 dāvanu kastītē — Mints/);
  assert.equal(makeOrderItem(product, { id:product.id, color:"Nezināma krāsa", quantity:1 }), null);
  assert.ok(makeOrderItem(product, { id:product.id, color:"Kā attēlā", quantity:1 }));
});

test("the toy brief produces eight listings with all colors and gift-box prices", () => {
  const groups = groupShopProducts(toyProducts);
  assert.equal(groups.length, 8);
  assert.equal(groups.flatMap(p => p.options).length, 28);
  for (const family of toyUpdate.families) {
    const product = groups.find(p => p.slug === family.slug);
    assert.ok(product);
    assert.equal(product.name, family.name);
    assert.equal(product.options.length, family.choices);
    assert.equal(product.price_cents, family.base_price_cents);
    for (const option of product.options) {
      assert.equal(option.price_cents, family.base_price_cents + (option.giftBox ? 300 : 0));
      assert.ok(product.options.some(other => other.color === option.color && other.giftBox !== option.giftBox));
      assert.ok(option.images.length);
      assert.ok(option.images.every(image => image.url.startsWith("/images/toy-products/")));
    }
  }
  for (const rabbit of groups.filter(p => p.options.length === 8)) {
    assert.deepEqual(Array.from(new Set(rabbit.options.map(o => o.color))), ["Rozā", "Zils", "Pelēks", "Dzeltens"]);
  }
});

test("rabbit colors retain their photos and original product URLs remain valid aliases", () => {
  const groups = groupShopProducts(toyProducts);
  const rabbit = groups.find(p => p.slug === "lalu-tamboretais-zakitis-ar-nonemamu-apkakliti");
  assert.equal(new Set(rabbit.options.filter(o => !o.giftBox).map(o => o.images[0].url)).size, 4);
  for (let number = 1; number <= 4; number++) assert.ok(rabbit.aliases.includes(`lalu-tamboretais-zakitis-ar-nonemamu-apkakliti-${number}`));
  for (const product of groups.filter(p => p.options.length === 2)) assert.ok(product.aliases.includes(product.slug));
});

test("the requested frog boy, corrected cat and availability flags are present", () => {
  const source = JSON.parse(readFileSync(new URL("../data/content-updates/2026-11-toys-source.json", import.meta.url), "utf8"));
  const groups = groupShopProducts(toyProducts);
  const boy = groups.find(p => p.slug === "tamboreta-varde-puika-varzu-puisitis");
  assert.equal(boy.price_cents, 2000);
  assert.equal(boy.images[0].url, "/images/toy-products/varde-puika.jpg");
  assert.match(boy.description, /Pieejami 4 gab\./);
  assert.match(boy.description, /24 cm/);
  const cat = groups.find(p => p.slug === "raibs-tamborets-kakis-ar-baltu-purninu-un-asti");
  assert.equal(cat.images[0].url, source.products.find(p => p.external_id === "3682398").images[0].url);
  assert.equal(cat.images.length, 8);
  const girl = groups.find(p => p.slug === "skaista-roku-radita-tamboreta-zaku-meitenite-kleitina");
  assert.equal(girl.is_top_product, true);
  assert.match(girl.description, /Pieejami 10 gab\./);
  assert.ok(groups.filter(p => p.slug.startsWith("tamborets-rotalu-lacis") || p.slug === cat.slug).every(p => p.is_limited_stock && /Pieejams 1 gab\./.test(p.description)));
});

test("all old ring and set listings remain separate despite identical headings", () => {
  const groups = groupShopProducts(teethingProducts);
  assert.equal(groups.length, 100);
  assert.equal(groups.filter(p => p.categorySlugs.includes("grauzamrinki")).length, 54);
  assert.equal(groups.filter(p => p.categorySlugs.includes("komplekti")).length, 46);
  assert.equal(groups.flatMap(p => p.options).length, teethingProducts.length);
  assert.equal(new Set(groups.flatMap(p => p.aliases)).size, teethingProducts.length);
  for (const group of groups) {
    const family = teething.families.find(f => f.slug === group.slug);
    assert.ok(family);
    assert.equal(group.name, family.title);
    assert.equal(group.options.length, family.choices);
    assert.ok(group.images.every(i => i.url.startsWith("/images/teething-products/")));
    assert.ok(group.options.every(o => o.stock_status === "in_stock"));
  }
});

test("large rings have both packaging prices and small rings keep all three numbered choices", () => {
  const groups = groupShopProducts(teethingProducts);
  for (const family of teething.families.filter(f => f.category === "grauzamrinki")) {
    const group = groups.find(p => p.slug === family.slug);
    assert.match(group.description, /Pieejami 10 gab\./);
    if (family.small) {
      assert.equal(new Set(group.options.map(o => o.pack)).size, 3);
      assert.deepEqual(Array.from(new Set(group.options.map(o => o.pack))).sort(), ["Nr. 1", "Nr. 2", "Nr. 3"]);
      assert.equal(group.options.length, 6);
      assert.match(group.description, /3,5 cm/);
      for (const option of group.options) assert.equal(option.price_cents, option.giftBox ? 1000 : 800);
    } else {
      assert.equal(group.price_cents, 1000);
      for (const option of group.options) {
        assert.equal(option.price_cents, option.giftBox ? 1300 : 1000);
        assert.ok(group.options.some(other => other.color === option.color && other.giftBox !== option.giftBox));
      }
      assert.match(group.description, /5,5 cm/);
    }
  }
});

test("set descriptions and legacy choice prices are preserved, including enquiry pricing", () => {
  const archive = JSON.parse(readFileSync(new URL("../data/content-updates/2026-11-teething-source.json", import.meta.url), "utf8"));
  for (const product of teethingProducts.filter(p => p.category === "komplekti")) {
    const original = archive.products.find(p => p.external_id === product.source_id);
    assert.equal(product.description, original.description);
    const sourcePrices = original.api.variants.length ? original.api.variants.map(v => v.price === null ? null : Math.round(v.price * 100)) : [Math.round(original.api.price * 100)];
    assert.ok(sourcePrices.includes(product.price_cents));
  }
  assert.ok(teethingProducts.filter(p => p.source_id === "2968143").every(p => p.price_cents === null));
});

test("numbered mice share one card with six colours and both packaging choices", () => {
  const group = groupShopProducts(products).find(product => product.slug === "grabulis-pelite");
  assert.ok(group);
  assert.equal(group.options.length, 12);
  assert.equal(new Set(group.options.map(option => option.color)).size, 6);
  assert.equal(group.price_cents, 1000);
  for (const color of new Set(group.options.map(option => option.color))) {
    const choices = group.options.filter(option => option.color === color);
    assert.equal(choices.find(option => option.giftBox).price_cents, 1300);
    assert.equal(choices.find(option => !option.giftBox).price_cents, 1000);
    assert.notEqual(choices[0].id, choices[1].id);
  }
  const grey = group.options.find(option => option.color === "pelēka ar fuksiju");
  assert.match(grey.images[0].url, /pelites-pelekas/);
  assert.equal(group.aliases.length, 12);
});

test("snails have one product and preserve unknown prices for all three colours", () => {
  const groups = groupShopProducts(products);
  const snail = groups.find(product => product.slug === "grabulis-gliemezitis");
  assert.equal(groups.filter(product => product.name.startsWith("Grabulītis “Gliemezītis”")).length, 1);
  assert.equal(snail.options.length, 3);
  assert.ok(snail.options.every(option => option.price_cents === null));
  assert.ok(snail.options.some(option => option.color === "dzeltens"));
});

test("the newborn set has a gift-box choice and multipacks become choices on one card", () => {
  const groups = groupShopProducts(products);
  const gift = groups.find(product => product.slug === "davanu-komplekts-kengurs");
  assert.equal(gift.options.length, 2);
  assert.equal(gift.options.find(option => option.giftBox).price_cents, 6300);
  assert.equal(gift.options.find(option => !option.giftBox).price_cents, 6000);
  assert.equal(groups.find(product => product.slug === "engelisi").options.length, 5);
  assert.equal(groups.find(product => product.slug === "dekorativas-senites").options.length, 3);
});

test("legacy colour variations retain their matching photos and aliases", () => {
  const base = products[0];
  const variants = ["rozā", "zils"].map((color, index) => ({ ...base, id: `old-${index}`, slug: `grauzamrinkis-un-grabulitis-kakis-${index}`, name: `Graužamriņķis un grabulītis “Kaķis” — ${color}`, images: [{url: `/photo-${color}.jpg`,alt:color}] }));
  const grouped = groupShopProducts(variants);
  assert.equal(grouped.length, 1);
  assert.equal(grouped[0].options[1].images[0].url, "/photo-zils.jpg");
  assert.ok(grouped[0].aliases.includes(variants[1].slug));
});

test("checkout keeps colours on separate lines and merges only identical selections", () => {
  const items = normalizeCheckoutItems([{id:"one",color:"Rozā",quantity:2},{id:"one",color:"Zils",quantity:1},{id:"one",color:"Rozā",quantity:3}]);
  assert.equal(items.length, 2);
  assert.equal(items.find(item => item.color === "Rozā").quantity, 5);
  assert.equal(items.find(item => item.color === "Zils").quantity, 1);
  assert.equal(normalizeCheckoutItems([{id:"one",quantity:200}])[0].quantity, 99);
});

test("checkout validates colour and charges server prices for boxed and unboxed selections", () => {
  const product = {id:"one",slug:"one",name:"Pelīte",price_cents:1000,currency:"EUR",stock_status:"in_stock",shop_product_colors:[{shop_colors:{name:"Rozā"}}]};
  assert.equal(makeOrderItem(product,{id:"one",quantity:1,color:"Invented"}),null);
  const unboxed = makeOrderItem(product,{id:"one",quantity:2,color:"Rozā",price_cents:1});
  assert.equal(unboxed.line_total_cents,2000);
  assert.equal(unboxed.selected_color,"Rozā");
  assert.match(unboxed.product_name,/Rozā/);
  const boxed = makeOrderItem({...product,id:"box",name:"Pelīte dāvanu kastītē",price_cents:1300},{id:"box",quantity:1});
  assert.equal(boxed.unit_price_cents,1300);
  assert.equal(makeOrderItem({...product,price_cents:null},{id:"one",quantity:1}),null);
  assert.equal(makeOrderItem({...product,stock_status:"sold_out"},{id:"one",quantity:1}),null);
});
