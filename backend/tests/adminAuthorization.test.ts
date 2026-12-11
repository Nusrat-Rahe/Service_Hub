import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import { requireAdmin } from "../src/middleware/requireAdmin";

test("admin middleware rejects requests without an authenticated session", () => {
  const request = { cookies: {} } as Request;
  const state: { status?: number; body?: unknown } = {};
  const response = {
    status(code: number) {
      state.status = code;
      return this;
    },
    json(body: unknown) {
      state.body = body;
      return this;
    },
  } as unknown as Response;
  let nextCalled = false;

  requireAdmin(request, response, () => { nextCalled = true; });

  assert.equal(state.status, 401);
  assert.deepEqual(state.body, { message: "Sign-in is required." });
  assert.equal(nextCalled, false);
});
