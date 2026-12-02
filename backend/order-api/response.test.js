import { test } from "node:test";
import assert from "node:assert";
import { makeResponse } from "./response.js";

test("sets the status code", () => {
  assert.strictEqual(makeResponse(202, {}).statusCode, 202);
});

test("sets the JSON content-type header", () => {
  const result = makeResponse(200, {});
  assert.strictEqual(result.headers["content-type"], "application/json");
});

test("body is a JSON string that parses back to the original object", () => {
  const result = makeResponse(202, { orderId: "abc", status: "RECEIVED" });
  assert.strictEqual(typeof result.body, "string");
  assert.deepStrictEqual(JSON.parse(result.body), {
    orderId: "abc",
    status: "RECEIVED",
  });
});