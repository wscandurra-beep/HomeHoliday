import test from 'node:test';
import assert from 'node:assert/strict';
import { filterListingGroups, groupListings } from '../src/listingGrouping.ts';

test('filtering listing sources retains the saved property identity', () => {
  const base = {title:'Trilocale Via Roma',location:'Bardonecchia',price:180000,sqm:70,firstSeenAt:'2026-01-01',lastSeenAt:'2026-01-02',duplicateGroupId:'same'};
  const a={...base,source:'A',externalId:'1'}, b={...base,source:'B',externalId:'2'};
  const groups=groupListings([a,b],{manualGroups:[],separatedPairs:[]});
  assert.equal(groups.length,1);
  const filtered=filterListingGroups(groups,[b]);
  assert.equal(filtered[0].id,groups[0].id);
  assert.deepEqual(filtered[0].sources,[b]);
  assert.equal(filtered[0].primary,b);
  assert.deepEqual(filterListingGroups(groups,[]),[]);
});
