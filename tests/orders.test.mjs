import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import ts from 'typescript';
const source=readFileSync(new URL('../lib/order-status.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}});
const exports={};runInNewContext(outputText,{exports,Intl,Date});
const {orderTransitionError:validate,orderReference}=exports;
const order=(fulfillment_status='new',status='paid',code='omniva')=>({fulfillment_status,status,delivery:{code}});

test('fulfillment never advances unpaid, cancelled or refunded payments',()=>{
  for(const payment of ['pending','cancelled','refunded','payment_mismatch']) {
    assert.ok(validate(order('new',payment),'preparing',''));
    assert.equal(validate(order('new',payment),'cancelled',''),null);
  }
});
test('paid parcel follows preparing, ready, shipped and completed with tracking',()=>{
  assert.equal(validate(order(),'preparing',''),null);
  assert.equal(validate(order('preparing'),'ready',''),null);
  assert.ok(validate(order('ready'),'shipped',''));
  assert.equal(validate(order('ready'),'shipped','TRACK123'),null);
  assert.ok(validate(order('ready'),'completed','TRACK123'));
  assert.equal(validate(order('shipped'),'completed','TRACK123'),null);
});
test('pickup completes without shipment and cancellation can be reopened',()=>{
  assert.ok(validate(order('ready','paid','pickup'),'shipped','TRACK123'));
  assert.equal(validate(order('ready','paid','pickup'),'completed',''),null);
  assert.equal(validate(order('cancelled','pending'),'new',''),null);
  assert.ok(validate(order('completed'),'preparing',''));
  assert.equal(validate(order('completed'),'completed',''),null);
});
test('notes can be saved without changing fulfillment and order references remain stable',()=>{
  assert.equal(validate(order('new','pending'),'new',''),null);
  assert.equal(orderReference(1),'LALU-00001');
  assert.equal(orderReference('100000'),'LALU-100000');
});
