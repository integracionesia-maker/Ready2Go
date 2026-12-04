// node --test src/shell/instalacion/dispositivo.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { equipoDe } from "./dispositivo.js";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const MAC_SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const MAC_CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 Edg/130.0";

test("iPhone, iPad disfrazado de Mac y navegador dentro de otra app", () => {
  assert.equal(equipoDe(IPHONE, 5), "iphone");
  assert.equal(equipoDe(MAC_SAFARI, 5), "iphone");
  assert.equal(equipoDe(`${IPHONE} Instagram 300`, 5), "iphone-visor");
});

test("Android y su visor interno", () => {
  assert.equal(equipoDe(ANDROID, 5), "android");
  assert.equal(equipoDe(ANDROID.replace("Pixel 8)", "Pixel 8; wv)"), 5), "android-visor");
  assert.equal(equipoDe(`${ANDROID} FBAN/EMA`, 5), "android-visor");
});

test("computadoras", () => {
  assert.equal(equipoDe(MAC_SAFARI, 0), "mac-safari");
  assert.equal(equipoDe(MAC_CHROME, 0), "computadora");
  assert.equal(equipoDe(WINDOWS, 0), "computadora");
  assert.equal(equipoDe("Mozilla/5.0 (Windows NT 10.0; rv:130.0) Gecko/20100101 Firefox/130.0", 0), "firefox");
});
