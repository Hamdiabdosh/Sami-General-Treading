import request from "supertest";
import app from "../app.js";

const BASE = "/api";

export async function loginAs(username, password) {
  const res = await request(app)
    .post(`${BASE}/auth/login`)
    .send({ username, password });
  if (res.status !== 200) {
    throw new Error(`Login failed: ${res.body?.error || res.text}`);
  }
  return res.body.token;
}

export async function apiGet(url, token) {
  return request(app)
    .get(`${BASE}${url}`)
    .set("Authorization", `Bearer ${token}`);
}

export async function apiPost(url, token, body) {
  return request(app)
    .post(`${BASE}${url}`)
    .set("Authorization", `Bearer ${token}`)
    .set("Content-Type", "application/json")
    .send(body);
}

export async function apiPut(url, token, body) {
  return request(app)
    .put(`${BASE}${url}`)
    .set("Authorization", `Bearer ${token}`)
    .set("Content-Type", "application/json")
    .send(body);
}
