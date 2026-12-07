import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import pg from 'pg';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function load(path,imports={}) {const source=readFileSync(new URL(path,import.meta.url),'utf8');const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});const exports={};runInNewContext(outputText,{exports,require:name=>name==='server-only'?{}:imports[name]??require(name),Intl,Date});return exports;}

test('real database: orders, histories, payment guards, filters, stale edits and private access',async()=>{
  assert.ok(process.env.SUPABASE_DATABASE_URL,'SUPABASE_DATABASE_URL is required');
  const client=new pg.Client({connectionString:process.env.SUPABASE_DATABASE_URL,ssl:{rejectUnauthorized:false}});
  await client.connect();
  let authorized=true;
  const orders=load('../lib/admin/orders.ts',{
    './auth':{requireAdmin:async()=>{if(!authorized)throw new Error('Unauthorized');return {email:'qa@example.com'};}},
    './db':{adminQuery:async(sql,params)=>(await client.query(sql,params)).rows,adminTransaction:async work=>work(client)},
    '@/lib/order-status':load('../lib/order-status.ts'),
  });
  try {
    await client.query('begin');
    await client.query('set local role service_role');
    const {rows:[order]}=await client.query("insert into public.shop_orders(amount_cents,currency,is_test,provider_payload,delivery,items) values(1500,'EUR',true,'{\"test\":\"1\"}',$1,$2) returning id,revision,order_number",[JSON.stringify({name:'TEST CMS QA - rollback only',email:'qa@example.com',code:'omniva',price_cents:300}),JSON.stringify([{product_name:'TEST Toy',quantity:1,unit_price_cents:1200,line_total_cents:1200}])]);
    await client.query('reset role');
    let detail=await orders.getOrder(order.id);
    assert.equal(detail.events.length,1);
    assert.equal(detail.events[0].event_type,'created');
    assert.match(await orders.saveOrder(order.id,0,'preparing','',''),/apmaksas/);
    await client.query("update public.shop_orders set status='paid',paid_at=now(),provider_request_id='TEST-QA' where id=$1",[order.id]);
    assert.equal(await orders.saveOrder(order.id,1,'preparing','QA note',''),null);
    detail=await orders.getOrder(order.id);
    assert.equal(detail.order.fulfillment_status,'preparing');
    assert.equal(detail.events[0].actor,'qa@example.com');
    assert.equal(detail.events.some(e=>e.event_type==='payment'),true);
    assert.match(await orders.saveOrder(order.id,1,'ready','stale note',''),/mainījies/);
    assert.equal(await orders.saveOrder(order.id,2,'ready','QA note',''),null);
    assert.match(await orders.saveOrder(order.id,3,'shipped','',''),/izsekošanas/);
    assert.equal(await orders.saveOrder(order.id,3,'shipped','QA note','TEST123'),null);
    assert.equal(await orders.saveOrder(order.id,4,'completed','QA note','TEST123'),null);
    const testList=await orders.listOrders({mode:'test',q:String(order.order_number),fulfillment:'completed'});
    assert.ok(testList.rows.some(o=>o.id===order.id));
    const liveList=await orders.listOrders({mode:'live',q:String(order.order_number)});
    assert.ok(!liveList.rows.some(o=>o.id===order.id));
    const summary=await orders.getOrderOverview();
    assert.ok(summary.summary.tests>=1);
    assert.ok(!summary.recent.some(o=>o.id===order.id));
    assert.equal((await orders.listOrders({mode:'all',q:"' or 1=1 --"})).total,0);
    assert.match(await orders.recordFullRefund(order.id,5,'QA-REFUND',false),/Apstiprini/);
    assert.equal(await orders.recordFullRefund(order.id,5,'QA-REFUND',true),null);
    detail=await orders.getOrder(order.id);
    assert.equal(detail.order.status,'refunded');
    assert.match(detail.events[0].note,/QA-REFUND/);
    assert.match(await orders.recordFullRefund(order.id,6,'QA-REFUND',true),/apmaksātam/);
    authorized=false;
    await assert.rejects(orders.getOrder(order.id),/Unauthorized/);
    await assert.rejects(orders.listOrders({}),/Unauthorized/);
    await assert.rejects(orders.saveOrder(order.id,5,'completed','',''),/Unauthorized/);
    await assert.rejects(orders.recordFullRefund(order.id,6,'QA-REFUND',true),/Unauthorized/);
    for (const role of ['anon','authenticated']) {
      await client.query('savepoint access_test');
      await client.query(`set local role ${role}`);
      await assert.rejects(client.query('select * from public.shop_orders limit 1'),e=>e.code==='42501');
      await client.query('rollback to savepoint access_test');
      await client.query('savepoint history_test');
      await client.query(`set local role ${role}`);
      await assert.rejects(client.query('select * from public.shop_order_events limit 1'),e=>e.code==='42501');
      await client.query('rollback to savepoint history_test');
    }
    await client.query('savepoint mode_test');
    await assert.rejects(client.query('update public.shop_orders set is_test=false where id=$1',[order.id]),/cannot be changed/);
    await client.query('rollback to savepoint mode_test');
  } finally {await client.query('rollback');await client.end();}
});
