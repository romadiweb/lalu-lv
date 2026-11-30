import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

// Preview: node --env-file=.env.local scripts/import-teething-products.mjs
// Import bundled assets: add --apply (deploy public/images/teething-products with the app).
// Upload to independent CMS storage and import: add --apply --upload-images.
const content = JSON.parse(await readFile(new URL("../data/content-updates/2026-11-teething.json", import.meta.url), "utf8"));
const apply = process.argv.includes("--apply");
const upload = process.argv.includes("--upload-images");
if (new Set(content.products.map(p => p.slug)).size !== content.products.length) throw new Error("Duplicate product slugs");
if (new Set(content.products.map(p => p.external_id)).size !== content.products.length) throw new Error("Duplicate external IDs");
if (content.families.length !== content.source_counts.grauzamrinki + content.source_counts.komplekti) throw new Error("Source coverage mismatch");

const imageUrls = new Map();
const files = new Map();
for (const asset of content.assets) {
  const bytes = await readFile(new URL(`../public${asset.url}`, import.meta.url));
  if (createHash("sha256").update(bytes).digest("hex") !== asset.sha256) throw new Error(`Corrupt asset: ${asset.url}`);
  const metadata = await sharp(bytes).metadata();
  if (!metadata.width || !metadata.height) throw new Error(`Invalid image: ${asset.url}`);
  imageUrls.set(asset.url, asset.url);
  files.set(asset.url, bytes);
}
for (const product of content.products) {
  if (!product.images.length || product.images.some(i => !imageUrls.has(i.url))) throw new Error(`Missing gallery: ${product.slug}`);
}
console.log(JSON.stringify({ listings: content.source_counts, choices: content.products.length, downloadedImages: files.size, notes: content.notes }, null, 2));
if (!apply) process.exit(0);
if (!process.env.SUPABASE_DATABASE_URL) throw new Error("Missing SUPABASE_DATABASE_URL");
if (upload) {
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing SUPABASE_SECRET_KEY for image uploads");
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: bucket, error: bucketError } = await supabase.storage.getBucket("cms-images");
  if (bucketError || !bucket?.public) throw new Error("The existing public cms-images bucket is required");
  let uploaded = 0;
  const queue = [...content.assets];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const asset = queue.shift();
      const path = `teething-products/${asset.url.split("/").pop()}`;
      const contentType = asset.url.endsWith(".png") ? "image/png" : asset.url.endsWith(".webp") ? "image/webp" : "image/jpeg";
      const bytes = files.get(asset.url);
      const { error } = await supabase.storage.from("cms-images").upload(path, bytes, { contentType, cacheControl: "31536000", upsert: false });
      if (error && !["409", "Duplicate"].includes(String(error.statusCode)) && error.message !== "The resource already exists") throw error;
      const { data } = supabase.storage.from("cms-images").getPublicUrl(path);
      const response = await fetch(data.publicUrl);
      if (!response.ok || createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex") !== asset.sha256) throw new Error(`Upload verification failed: ${path}`);
      imageUrls.set(asset.url, data.publicUrl);
      uploaded++;
      if (uploaded % 50 === 0) console.log(`Uploaded and verified ${uploaded}/${content.assets.length} images`);
    }
  }));
  console.log(`Uploaded and verified all ${uploaded} images`);
}

const client = new pg.Client({ connectionString: process.env.SUPABASE_DATABASE_URL, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query("begin");
  const externalIds = content.products.map(p => p.external_id);
  const slugs = content.products.map(p => p.slug);
  const existing = (await client.query("select * from shop_products where external_id=any($1::text[]) or slug=any($2::text[])", [externalIds, slugs])).rows;
  const ids = existing.map(p => p.id);
  const backup = {
    products: existing,
    images: (await client.query("select * from shop_product_images where product_id=any($1::uuid[])", [ids])).rows,
    product_categories: (await client.query("select * from shop_product_categories where product_id=any($1::uuid[])", [ids])).rows,
    categories: (await client.query("select * from shop_categories where slug=any($1::text[])", [["grauzamrinki", "komplekti"]])).rows,
  };
  const directory = join(tmpdir(), "lalu-content-backups");
  await mkdir(directory, { recursive: true });
  const backupPath = join(directory, `teething-${Date.now()}.json`);
  await writeFile(backupPath, JSON.stringify(backup, null, 2));
  const parent = (await client.query("select id from shop_categories where slug='rotallietas'")).rows[0];
  if (!parent) throw new Error("Missing Rotaļlietas category");
  const categories = new Map();
  for (const [slug, name, order] of [["grauzamrinki", "Graužamriņķi", 16], ["komplekti", "Komplekti", 17]]) {
    const first = content.products.find(p => p.category === slug);
    const result = await client.query(`insert into shop_categories (slug,name,parent_id,sort_order,is_active,image_url,image_alt)
      values ($1,$2,$3,$4,true,$5,$2)
      on conflict (slug) do update set name=excluded.name,parent_id=excluded.parent_id,sort_order=excluded.sort_order,is_active=true,image_url=excluded.image_url,image_alt=excluded.image_alt returning id`,
      [slug, name, parent.id, order, imageUrls.get(first.images[0].url)]);
    categories.set(slug, result.rows[0].id);
  }
  for (const product of content.products) {
    const result = await client.query(`insert into shop_products (external_id,slug,name,short_description,description,price_cents,currency,status,stock_status,is_washable,sort_order,old_url,published_at)
      values ($1,$2,$3,$4,$5,$6,'EUR','published','in_stock',$7,$8,$9,now())
      on conflict (external_id) do update set name=excluded.name,short_description=excluded.short_description,description=excluded.description,price_cents=excluded.price_cents,status=excluded.status,stock_status=excluded.stock_status,is_washable=excluded.is_washable,sort_order=excluded.sort_order,old_url=excluded.old_url,published_at=coalesce(shop_products.published_at,excluded.published_at) returning id`,
      [product.external_id, product.slug, product.name, product.short_description, product.description, product.price_cents, product.is_washable, product.sort_order, product.old_url]);
    const id = result.rows[0].id;
    await client.query("update shop_product_categories set is_primary=false where product_id=$1 and is_primary", [id]);
    await client.query(`insert into shop_product_categories (product_id,category_id,is_primary,sort_order) values ($1,$2,true,0)
      on conflict (product_id,category_id) do update set is_primary=true`, [id, categories.get(product.category)]);
    // Replace only this import's galleries. Original rows are backed up above.
    await client.query("delete from shop_product_images where product_id=$1", [id]);
    await client.query(`insert into shop_product_images (product_id,url,alt,sort_order,is_primary)
      select $1,x.value->>'url',x.value->>'alt',(x.ordinality-1)::integer,x.ordinality=1
      from jsonb_array_elements($2::jsonb) with ordinality as x(value,ordinality)`,
      [id, JSON.stringify(product.images.map(i => ({ url: imageUrls.get(i.url), alt: i.alt })))]);
  }
  const checks = (await client.query(`select p.external_id,p.name,p.price_cents,p.stock_status,p.status,p.old_url,
      count(i.id)::integer image_count,bool_and(i.url like $2) images_independent
    from shop_products p join shop_product_images i on i.product_id=p.id
    where p.external_id=any($1::text[]) group by p.id`, [externalIds, upload ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/cms-images/teething-products/%` : "/images/teething-products/%"])).rows;
  if (checks.length !== content.products.length) throw new Error("Product count mismatch");
  const expected = new Map(content.products.map(p => [p.external_id, p]));
  for (const actual of checks) {
    const product = expected.get(actual.external_id);
    if (actual.name !== product.name || actual.price_cents !== product.price_cents || actual.stock_status !== "in_stock" || actual.status !== "published" || actual.image_count !== product.images.length || !actual.images_independent) throw new Error(`Product verification failed: ${actual.external_id}`);
  }
  await client.query("commit");
  console.log(`Verified and imported ${content.families.length} listings (${checks.length} choices), with all galleries. Backup: ${backupPath}`);
  console.log(upload ? "All images are uploaded to CMS storage and verified byte for byte." : "Images use bundled project paths. Deploy the public image files with the application.");
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  await client.end();
}
