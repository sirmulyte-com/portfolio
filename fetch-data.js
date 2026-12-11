// Build-time script: exports Airtable records to a static data.json.
// Runs in CI (GitHub Actions) or locally. The Airtable token is read from the
// environment and never shipped to the browser.
//
//   AIRTABLE_PAT=... AIRTABLE_BASE_ID=... [AIRTABLE_TABLE=data-airtable] node fetch-data.js

const fs = require('fs');
const path = require('path');

const PAT = process.env.AIRTABLE_PAT;
const BASE_ID = process.env.AIRTABLE_BASE_ID;
const TABLE = process.env.AIRTABLE_TABLE || 'data-airtable';
const VIEW = process.env.AIRTABLE_VIEW || 'Grid view';
const OUT = process.env.OUT || 'data.json';

if (!PAT || !BASE_ID) {
  console.error('Missing AIRTABLE_PAT or AIRTABLE_BASE_ID. Set them as environment variables or GitHub Actions secrets.');
  process.exit(1);
}

async function fetchAllRecords() {
  const records = [];
  let offset;

  do {
    const url = new URL(`https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(TABLE)}`);
    url.searchParams.set('pageSize', '100');
    url.searchParams.set('view', VIEW);
    if (offset) url.searchParams.set('offset', offset);

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${PAT}` },
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Airtable API error ${res.status}: ${body}`);
    }

    const data = await res.json();
    records.push(...data.records);
    offset = data.offset;
  } while (offset);

  return records;
}

function mapRecord(record) {
  const f = record.fields || {};
  const media = Array.isArray(f.media)
    ? f.media
        .filter((file) => file && file.url)
        .map((file) => ({ url: file.url, type: file.type || '' }))
    : [];

  return {
    Order: f.Order,
    tierOne: f.tierOne,
    tierTwo: f.tierTwo,
    tierThree: f.tierThree,
    tierFour: f.tierFour,
    media,
  };
}

(async () => {
  const records = await fetchAllRecords();
  const data = records.map(mapRecord);

  // Preserve the intended ordering by the "Order" field.
  data.sort((a, b) => {
    const ao = typeof a.Order === 'number' ? a.Order : Number.MAX_SAFE_INTEGER;
    const bo = typeof b.Order === 'number' ? b.Order : Number.MAX_SAFE_INTEGER;
    return ao - bo;
  });

  fs.writeFileSync(path.join(__dirname, OUT), JSON.stringify(data, null, 2));
  console.log(`Wrote ${data.length} records to ${OUT}`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
