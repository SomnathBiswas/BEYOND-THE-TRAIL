// Keep profile and race history in one signed snapshot per slot. The key
// never leaves IndexedDB. This detects edited data, not a modified game.
type Snapshot = { text: string; tag: ArrayBuffer };
type Slot = { profile: string; records: string };
const slots = new Map<boolean, Slot>();
let db: IDBDatabase | undefined;
let key: CryptoKey;
let queue = Promise.resolve();
const bytes = (box: boolean, text: string) =>
  new TextEncoder().encode(String(box) + ":" + text);

function transaction<T>(
  mode: IDBTransactionMode,
  operation: (s: IDBObjectStore) => IDBRequest<T>,
) {
  return new Promise<T>((resolve, reject) => {
    const tx = db!.transaction("profiles", mode);
    const request = operation(tx.objectStore("profiles"));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
export function profileText(box: boolean) {
  return slots.get(box)?.profile ?? localStorage.getItem("trail1" + box);
}
export function recordText(box: boolean) {
  return (
    slots.get(box)?.records ?? localStorage.getItem("rallygon.records." + box)
  );
}
export let storageWarning = "";
export async function openProfiles() {
  try {
    if (!globalThis.crypto?.subtle || !globalThis.indexedDB) throw new Error();
    db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("rallygon-v1", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("profiles");
      req.onsuccess = () => resolve(req.result);
      req.onerror = req.onblocked = () =>
        reject(new Error("Storage unavailable"));
    });
    const newKey = await crypto.subtle.generateKey(
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    );
    key =
      (await transaction("readwrite", (s) => {
        const request = s.get("key");
        request.onsuccess = () => {
          if (!request.result) s.add(newKey, "key");
        };
        return request;
      })) ?? newKey;
    for (const box of [false, true]) {
      const list: Snapshot[] | undefined = await transaction("readonly", (s) =>
        s.get(String(box)),
      );
      if (!list) {
        const profile = profileText(box) ?? "null";
        const records = recordText(box) ?? "[]";
        slots.set(box, { profile, records });
        if (profile !== "null" || records !== "[]")
          saveProfile(box, profile, records);
        continue;
      }
      for (const item of Array.isArray(list) ? list.slice(0, 2) : []) {
        try {
          if (
            await crypto.subtle.verify(
              "HMAC",
              key,
              item.tag,
              bytes(box, item.text),
            )
          ) {
            slots.set(box, JSON.parse(item.text));
            break;
          }
        } catch {}
        storageWarning = "Save changed · checked backup";
      }
      if (!slots.has(box)) {
        storageWarning = "Save check failed · progress unavailable";
        slots.set(box, { profile: "null", records: "[]" });
      }
    }
  } catch {
    db = undefined;
    slots.clear();
    storageWarning = "Browser storage protection unavailable";
  }
}
export function saveProfile(
  box: boolean,
  profile: string,
  records?: string,
  reset = false,
) {
  if (!db) {
    localStorage.setItem("trail1" + box, profile);
    if (records !== undefined)
      localStorage.setItem("rallygon.records." + box, records);
    return;
  }
  const prior = slots.get(box)!;
  const next = { profile, records: records ?? prior.records };
  slots.set(box, next);
  // Serialise writes so slower signatures cannot replace a newer save.
  queue = queue
    .then(async () => {
      const text = JSON.stringify(next);
      const tag = await crypto.subtle.sign("HMAC", key, bytes(box, text));
      await transaction("readwrite", (s) => {
        const request = s.get(String(box));
        request.onsuccess = () => {
          const list = request.result;
          const backup =
            Array.isArray(list) && !reset
              ? list.find((item) => item?.text === JSON.stringify(prior))
              : undefined;
          s.put(
            backup ? [{ text, tag }, backup] : [{ text, tag }],
            String(box),
          );
        };
        return request;
      });
      try {
        localStorage.removeItem("trail1" + box);
        localStorage.removeItem("rallygon.records." + box);
      } catch {}
    })
    .catch(() => {
      storageWarning = "Could not save progress";
    });
}
