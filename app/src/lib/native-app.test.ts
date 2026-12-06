import { test } from "node:test";
import assert from "node:assert/strict";
import { onAppLinkOpen } from "./native-app";

type Cb = (ev: { url: string }) => void;

// Mimics what the iOS/Android shell injects (JSExport): addListener returns
// the { remove } handle directly, not a Promise.
function installShell(returnPromise: boolean) {
  const state: { cb: Cb | null; removed: number } = { cb: null, removed: 0 };
  const handle = { remove: () => void state.removed++ };
  (globalThis as unknown as { window: unknown }).window = {
    Capacitor: {
      isNativePlatform: () => true,
      isPluginAvailable: (n: string) => n === "App",
      Plugins: {
        App: {
          addListener: (_e: string, cb: Cb) => {
            state.cb = cb;
            return returnPromise ? Promise.resolve(handle) : handle;
          },
        },
      },
    },
  };
  return state;
}

for (const returnPromise of [false, true]) {
  test(`onAppLinkOpen works when addListener returns ${returnPromise ? "a Promise" : "the handle"}`, async () => {
    const shell = installShell(returnPromise);
    const went: string[] = [];
    const stop = onAppLinkOpen((p) => went.push(p));
    shell.cb?.({ url: "https://activelyskin.com/concern/acne?x=1" });
    shell.cb?.({ url: "https://evil.example/concern/acne" });
    assert.deepEqual(went, ["/concern/acne?x=1"]);
    await Promise.resolve();
    await Promise.resolve();
    stop();
    assert.equal(shell.removed, 1);
  });
}

test("onAppLinkOpen does nothing in a browser", () => {
  (globalThis as unknown as { window: unknown }).window = {};
  assert.doesNotThrow(() => onAppLinkOpen(() => {})());
});
