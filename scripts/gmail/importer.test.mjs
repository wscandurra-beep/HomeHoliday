import assert from 'node:assert/strict';
import test from 'node:test';
import { collapseBatchObservations, mergeListings, updateStores } from './importer.mjs';

const oldListing = {
  id: 'casa-1', externalId: '1', source: 'Casa.it', title: 'Trilocale a Bardonecchia', location: 'Bardonecchia',
  sourceUrl: 'https://www.casa.it/immobili/1/', price: 200000, sqm: 70, rooms: 3, status: 'ACTIVE',
  firstSeenAt: '2026-08-20T10:00:00.000Z', lastSeenAt: '2026-08-21T10:00:00.000Z',
  priceHistory: [{ price: 200000, capturedAt: '2026-08-20T10:00:00.000Z' }]
};

test('merge preserves firstSeenAt, the richer stored title and appends priceHistory only for a real change', () => {
  const incoming = { ...oldListing, title: 'Appartamento in vendita', price: 190000, firstSeenAt: '2026-08-27T10:00:00.000Z', lastSeenAt: '2026-08-27T10:00:00.000Z', receivedAt: '2026-08-27T10:00:00.000Z' };
  const merged = mergeListings([oldListing], [incoming])[0];
  assert.equal(merged.title, oldListing.title);
  assert.equal(merged.firstSeenAt, oldListing.firstSeenAt);
  assert.equal(merged.lastSeenAt, incoming.lastSeenAt);
  assert.equal(merged.status, 'UPDATED');
  assert.deepEqual(merged.priceHistory, [
    oldListing.priceHistory[0],
    { price: 190000, capturedAt: incoming.receivedAt }
  ]);
});

test('merge promotes an explicit-address title over a generic stored title', () => {
  const incoming = {
    ...oldListing,
    title: 'Trilocale in Via G. F. Medail 40, Bardonecchia',
    lastSeenAt: '2026-09-26T10:00:00.000Z',
    receivedAt: '2026-09-26T10:00:00.000Z'
  };
  const merged = mergeListings([oldListing], [incoming])[0];
  assert.equal(merged.title, incoming.title);
});

test('store update preserves unrelated provider status and annotates the Gmail run', () => {
  const result = updateStores(
    { listings: [oldListing], refreshedAt: oldListing.lastSeenAt, providerStatus: { subito: { ok: true } } },
    [], [oldListing], '2026-08-27T10:00:00.000Z', { messages: 1, imported: 1, unresolved: 0, excluded: 0 }
  );
  assert.equal(result.store.providerStatus.subito.ok, true);
  assert.equal(result.store.providerStatus.emailAlerts.count, 1);
  assert.equal(result.archiveListings.length, 1);
});

test('same-run repeated listings remain eligible for NEW same-day cross-platform grouping', () => {
  const observedAt = '2026-09-01T12:00:00.000Z';
  const candidate = (externalId, source, title) => ({
    externalId,
    source,
    title,
    location: 'Bardonecchia',
    price: 84000,
    sqm: 25,
    rooms: 1,
    status: 'NEW',
    firstSeenAt: observedAt,
    lastSeenAt: observedAt,
    receivedAt: observedAt,
    priceHistory: [{ price: 84000, capturedAt: observedAt }]
  });
  const casa = candidate('casa-new', 'Casa.it', 'Monolocale via Melezet, Bardonecchia');
  const idealista = candidate('idealista-new', 'Idealista', 'Appartamento a Bardonecchia');
  const repeatedCasa = { ...casa, lastSeenAt: '2026-09-02T10:00:00.000Z', receivedAt: '2026-09-02T10:00:00.000Z' };

  const result = updateStores(
    { listings: [], providerStatus: {} },
    [],
    [casa, idealista, repeatedCasa],
    repeatedCasa.receivedAt,
    { messages: 2, imported: 3, unresolved: 0, excluded: 0 }
  );

  const storedCasa = result.store.listings.find((item) => item.externalId === casa.externalId);
  const storedIdealista = result.store.listings.find((item) => item.externalId === idealista.externalId);
  assert.equal(storedCasa.status, 'ACTIVE');
  assert.equal(storedIdealista.status, 'NEW');
  assert.ok(storedCasa.duplicateGroupId);
  assert.equal(storedCasa.duplicateGroupId, storedIdealista.duplicateGroupId);
});

test('a dedicated price alert takes precedence over a later stale daily digest', () => {
  const priceDrop = {
    ...oldListing,
    price: 189000,
    receivedAt: '2026-09-07T16:27:01.000Z',
    lastSeenAt: '2026-09-07T16:27:01.000Z'
  };
  const staleDigest = {
    ...oldListing,
    price: 210000,
    receivedAt: '2026-09-08T09:22:50.000Z',
    lastSeenAt: '2026-09-08T09:22:50.000Z'
  };
  const collapsed = collapseBatchObservations([
    { listing: priceDrop, subject: 'Diminuzione di prezzo per la tua ricerca' },
    { listing: staleDigest, subject: 'Riepilogo giornaliero dei nuovi annunci' }
  ]);
  assert.equal(collapsed.length, 1);
  assert.equal(collapsed[0].price, 189000);
  assert.equal(collapsed[0].receivedAt, priceDrop.receivedAt);
  assert.equal(collapsed[0].lastSeenAt, staleDigest.lastSeenAt);
});

test('a price alert keeps the explicit address supplied by a later digest', () => {
  const priceDrop = {
    ...oldListing,
    title: 'Bilocale a Bardonecchia',
    price: 158000,
    receivedAt: '2026-09-25T20:55:55.000Z',
    lastSeenAt: '2026-09-25T20:55:55.000Z'
  };
  const staleDigest = {
    ...oldListing,
    title: 'Bilocale in Via Cavour 31, Bardonecchia',
    price: 162000,
    receivedAt: '2026-09-26T09:37:04.000Z',
    lastSeenAt: '2026-09-26T09:37:04.000Z'
  };
  const collapsed = collapseBatchObservations([
    { listing: priceDrop, subject: 'Diminuzione di prezzo per la tua ricerca' },
    { listing: staleDigest, subject: 'Riepilogo giornaliero dei nuovi annunci' }
  ]);
  assert.equal(collapsed[0].price, priceDrop.price);
  assert.equal(collapsed[0].title, staleDigest.title);
});

test('same-batch observations preserve the earliest firstSeenAt', () => {
  const first = {
    ...oldListing,
    firstSeenAt: '2026-12-04T17:38:32.000Z',
    lastSeenAt: '2026-12-04T17:38:32.000Z',
    receivedAt: '2026-12-04T17:38:32.000Z'
  };
  const recap = {
    ...oldListing,
    firstSeenAt: '2026-12-05T09:47:17.000Z',
    lastSeenAt: '2026-12-05T09:47:17.000Z',
    receivedAt: '2026-12-05T09:47:17.000Z'
  };
  const [collapsed] = collapseBatchObservations([
    { listing: first, subject: 'Un nuovo annuncio' },
    { listing: recap, subject: 'Riepilogo giornaliero dei nuovi annunci' }
  ]);
  assert.equal(collapsed.firstSeenAt, first.firstSeenAt);
  assert.equal(collapsed.lastSeenAt, recap.lastSeenAt);
});
