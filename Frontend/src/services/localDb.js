import { ServiceError } from "./errors.js";

const DB_NAME = "deployai-browser";
const DB_VERSION = 1;

const SCHEMA = {
  users: { keyPath: "_id", indexes: [{ name: "email", keyPath: "email", unique: true }] },
  sites: { keyPath: "_id", indexes: [{ name: "user", keyPath: "user" }] },
  orders: { keyPath: "id", indexes: [{ name: "user", keyPath: "user" }] },
  meta: { keyPath: "key" },
};

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new ServiceError("Your browser does not support IndexedDB storage.", { status: 503 }));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(new ServiceError("Could not open browser storage.", { status: 503 }));
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      const transaction = event.target.transaction;
      for (const [name, config] of Object.entries(SCHEMA)) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: config.keyPath });
        }
      }
      for (const [name, config] of Object.entries(SCHEMA)) {
        const store = transaction.objectStore(name);
        for (const index of config.indexes || []) {
          if (!store.indexNames.contains(index.name)) {
            store.createIndex(index.name, index.keyPath, { unique: index.unique });
          }
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
  return dbPromise;
}

function run(storeName, mode, fn) {
  return new Promise((resolve, reject) => {
    openDb()
      .then((db) => {
        const transaction = db.transaction([storeName], mode);
        const store = transaction.objectStore(storeName);
        const result = fn(store);
        transaction.oncomplete = () => resolve(result === undefined ? true : result);
        transaction.onerror = () => reject(transaction.error);
        if (result instanceof Promise) {
          result.then(resolve).catch(reject);
        }
      })
      .catch(reject);
  });
}

export async function dbPut(storeName, value) {
  return run(storeName, "readwrite", (store) => {
    const req = store.put(value);
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  });
}

export async function dbGet(storeName, id) {
  return run(storeName, "readonly", (store) => {
    const req = store.get(id);
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  });
}

export async function dbDelete(storeName, id) {
  return run(storeName, "readwrite", (store) => {
    const req = store.delete(id);
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  });
}

export async function dbGetAll(storeName) {
  return run(storeName, "readonly", (store) => {
    const req = store.getAll();
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  });
}

export async function dbGetByIndex(storeName, indexName, value) {
  return run(storeName, "readonly", (store) => {
    const req = store.index(indexName).get(value);
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  });
}
