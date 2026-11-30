import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import sharp from "sharp";

// Validate/preview by default; add --apply to update the catalog transactionally.
// All image files are bundled with the app, per the owner's deployment preference.
const update = process.argv.includes("--rattles-three") ? "rattles-3" : process.argv.includes("--rattles") ? "rattles" : "toys";
const content = JSON.parse(await readFile(new URL(`../data/content-updates/2026-11-${update}.json`, import.meta.url), "utf8"));
if (new Set(content.products.map(p => p.slug)).size !== content.products.length) throw new Error("Duplicate slugs");
const assets = new Set();
for (const asset of content.assets) {
  const bytes = await readFile(new URL(`../public${asset.url}`, import.meta.url));
  if (createHash("sha256").update(bytes).digest("hex") !== asset.sha256) throw new Error(`Corrupt image: ${asset.url}`);
  const metadata = await sharp(bytes).metadata();
  if (!metadata.width || !metadata.height) throw new Error(`Invalid image: ${asset.url}`);
  assets.add(asset.url);
}
for (const product of content.products) {
  if (!product.images.length || product.images.some(i => !assets.has(i.url))) throw new Error(`Missing gallery: ${product.slug}`);
}
console.log(JSON.stringify({ products: content.families.length, choices: content.products.length, downloadedImages: assets.size, notes: content.notes }, null, 2));
if (!process.argv.includes("--apply")) process.exit(0);
if (!process.env.SUPABASE_DATABASE_URL) throw new Error("Missing SUPABASE_DATABASE_URL");
const client = new pg.Client({ connectionString: process.env.SUPABASE_DATABASE_URL, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query("begin");
  const slugs = content.products.map(p => p.slug);
  const prior = (await client.query("select * from shop_products where slug=any($1::text[])", [slugs])).rows;
  const priorIds = prior.map(p => p.id);
  const backup = {
    products: prior,
    images: (await client.query("select * from shop_product_images where product_id=any($1::uuid[])", [priorIds])).rows,
    categories: (await client.query("select * from shop_product_categories where product_id=any($1::uuid[])", [priorIds])).rows,
    colors: (await client.query("select * from shop_product_colors where product_id=any($1::uuid[])", [priorIds])).rows,
    newSlugs: slugs.filter(slug => !prior.some(p => p.slug === slug)),
  };
  const directory = join(tmpdir(), "lalu-content-backups");
  await mkdir(directory, { recursive: true });
  const backupPath = join(directory, `${update}-${Date.now()}.json`);
  await writeFile(backupPath, JSON.stringify(backup, null, 2));
  const categorySlugs = [...new Set(content.products.map(p => p.category))];
  const categories = (await client.query("select id,slug from shop_categories where slug=any($1::text[]) and is_active", [categorySlugs])).rows;
  if (categories.length !== categorySlugs.length) throw new Error("Missing target categories");
  const { rows: imported } = await client.query(`insert into shop_products
    (slug,name,short_description,description,price_cents,currency,status,stock_status,is_washable,is_top_product,is_limited_stock,sort_order,old_url,published_at)
    select x.slug,x.name,x.short_description,x.description,x.price_cents,'EUR','published',x.stock_status,x.is_washable,x.is_top_product,x.is_limited_stock,x.sort_order,x.old_url,now()
    from jsonb_to_recordset($1::jsonb) as x(slug text,name text,short_description text,description text,price_cents integer,stock_status text,is_washable boolean,is_top_product boolean,is_limited_stock boolean,sort_order integer,old_url text)
    on conflict (slug) do update set name=excluded.name,short_description=excluded.short_description,description=excluded.description,price_cents=excluded.price_cents,status=excluded.status,stock_status=excluded.stock_status,is_washable=excluded.is_washable,is_top_product=excluded.is_top_product,is_limited_stock=excluded.is_limited_stock,sort_order=excluded.sort_order,old_url=excluded.old_url,published_at=coalesce(shop_products.published_at,excluded.published_at)
    returning id,slug`, [JSON.stringify(content.products)]);
  const ids = imported.map(p => p.id);
  // Preserve existing product/category links. New packaging choices inherit the base links.
  await client.query(`insert into shop_product_categories (product_id,category_id,is_primary,sort_order)
    select variant.id,links.category_id,links.is_primary,links.sort_order
    from shop_products variant join shop_products base on base.slug=regexp_replace(variant.slug,'-davanu-kastite$','')
    join shop_product_categories links on links.product_id=base.id
    where variant.id=any($1::uuid[]) and variant.slug like '%-davanu-kastite'
    on conflict (product_id,category_id) do nothing`, [ids]);
  await client.query("update shop_product_categories set is_primary=false where product_id=any($1::uuid[]) and is_primary", [ids]);
  await client.query(`insert into shop_product_categories (product_id,category_id,is_primary,sort_order)
    select p.id,c.id,true,0 from jsonb_to_recordset($1::jsonb) as x(slug text,category text)
    join shop_products p on p.slug=x.slug join shop_categories c on c.slug=x.category
    on conflict (product_id,category_id) do update set is_primary=true`, [JSON.stringify(content.products)]);
  if (content.palette) {
    const colorNames = [...new Set(content.products.flatMap(p => p.colors ?? content.palette))];
    await client.query(`insert into shop_colors(name) select unnest($1::text[]) on conflict(name) do nothing`, [colorNames]);
    await client.query("delete from shop_product_colors where product_id=any($1::uuid[])", [ids]);
    await client.query(`insert into shop_product_colors(product_id,color_id)
      select p.id,c.id from jsonb_to_recordset($1::jsonb) as x(slug text,colors jsonb)
      join shop_products p on p.slug=x.slug
      cross join lateral jsonb_array_elements_text(x.colors) as color(name)
      join shop_colors c on c.name=color.name`, [JSON.stringify(content.products.map(p => ({slug:p.slug,colors:p.colors ?? content.palette})))]);
  }
  await client.query("delete from shop_product_images where product_id=any($1::uuid[])", [ids]);
  await client.query(`insert into shop_product_images (product_id,url,alt,sort_order,is_primary)
    select p.id,i.value->>'url',i.value->>'alt',(i.ordinality-1)::integer,i.ordinality=1
    from jsonb_to_recordset($1::jsonb) as x(slug text,images jsonb)
    join shop_products p on p.slug=x.slug
    cross join lateral jsonb_array_elements(x.images) with ordinality as i(value,ordinality)`, [JSON.stringify(content.products)]);
  const rows = (await client.query(`select p.*,coalesce((select jsonb_agg(jsonb_build_object('url',i.url,'alt',i.alt) order by i.is_primary desc,i.sort_order) from shop_product_images i where i.product_id=p.id),'[]'::jsonb) as images
    from shop_products p where p.id=any($1::uuid[])`, [ids])).rows;
  if (rows.length !== content.products.length) throw new Error("Product count mismatch");
  const expected = new Map(content.products.map(p => [p.slug, p]));
  for (const actual of rows) {
    const product = expected.get(actual.slug);
    for (const field of ["name", "description", "short_description", "price_cents", "stock_status", "is_washable", "is_top_product", "is_limited_stock", "old_url"]) {
      if (actual[field] !== product[field]) throw new Error(`Verification failed: ${actual.slug}: ${field}`);
    }
    if (actual.status !== "published" || actual.images.length !== product.images.length || actual.images.some((image, index) => image.url !== product.images[index].url || image.alt !== product.images[index].alt)) throw new Error(`Gallery verification failed: ${actual.slug}`);
  }
  const orphan = await client.query("select p.slug from shop_products p where p.id=any($1::uuid[]) and not exists(select 1 from shop_product_categories pc where pc.product_id=p.id)", [ids]);
  if (orphan.rowCount) throw new Error("Missing product categories");
  if (content.palette) {
    const colors = (await client.query(`select p.slug,coalesce((select jsonb_agg(c.name) from shop_product_colors pc
      join shop_colors c on c.id=pc.color_id where pc.product_id=p.id),'[]'::jsonb) colors
      from shop_products p where p.id=any($1::uuid[])`, [ids])).rows;
    if (colors.length !== ids.length || colors.some(row => {
      const names = expected.get(row.slug).colors ?? content.palette;
      return row.colors.length !== names.length || row.colors.some(name => !names.includes(name));
    })) throw new Error("Color palette verification failed");
  }
  await client.query("commit");
  console.log(`Imported and verified ${content.families.length} products with ${rows.length} choices and complete local galleries. Backup: ${backupPath}`);
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  await client.end();
}
