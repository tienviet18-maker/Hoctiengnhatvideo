import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error: script .mjs không có kiểu
import { MAX_BYTES, parseBucketNames, parseBucketSize } from "../scripts/sync-audio-r2.mjs";

test("luật R2 dưới 9 GB và đọc dung lượng bucket từ wrangler", () => {
  assert.equal(MAX_BYTES, 9e9);
  assert.equal(parseBucketSize("name: x\nbucket_size: 1.5 GB\n"), 1.5 * 1024 ** 3);
  assert.equal(parseBucketSize("bucket_size:   11.5 MB"), 11.5 * 1024 ** 2);
  assert.equal(parseBucketSize("bucket_size: 0 B"), 0);
  assert.equal(parseBucketSize("object_count: 3"), null);
});

test("đọc tên bucket từ wrangler r2 bucket list", () => {
  const out = "Listing buckets...\nname:           miraigo-media\ncreation_date:  2026-12-01\n\nname:           vimai-studio-media\ncreation_date:  2026-11-20\n";
  assert.deepEqual(parseBucketNames(out), ["miraigo-media", "vimai-studio-media"]);
  assert.deepEqual(parseBucketNames("Listing buckets...\n"), []);
});
