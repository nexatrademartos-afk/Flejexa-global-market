
export type StoredProductDraftImage = {
  id: string;
  name: string;
  blob: Blob;
  originalBytes: number;
  compressedBytes: number;
};

export type ProductDraftRecord<TForm> = {
  key: string;
  adminUserId: string;
  savedAt: string;
  form: TForm;
  pendingImages: StoredProductDraftImage[];
};

const DATABASE_NAME = "flejexa-admin-local-drafts";
const DATABASE_VERSION = 1;
const STORE_NAME = "product-drafts";

function openProductDraftDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser does not support local product drafts."));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, {
          keyPath: "key",
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Could not open local draft storage."));
    request.onblocked = () =>
      reject(new Error("Local draft storage is blocked by another browser tab."));
  });
}

export async function getProductDraft<TForm>(
  key: string,
): Promise<ProductDraftRecord<TForm> | null> {
  const database = await openProductDraftDatabase();

  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(key);

      request.onsuccess = () => {
        resolve(
          (request.result as ProductDraftRecord<TForm> | undefined) ?? null,
        );
      };

      request.onerror = () =>
        reject(request.error ?? new Error("Could not read the local draft."));
    });
  } finally {
    database.close();
  }
}

export async function getProductDrafts<TForm>(
  adminUserId: string,
): Promise<ProductDraftRecord<TForm>[]> {
  const database = await openProductDraftDatabase();

  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).getAll();

      request.onsuccess = () => {
        const drafts = (
          (request.result as ProductDraftRecord<TForm>[] | undefined) ?? []
        )
          .filter(
            (draft) =>
              draft.adminUserId === adminUserId &&
              draft.key.startsWith(`${adminUserId}:draft:`),
          )
          .sort(
            (a, b) =>
              new Date(b.savedAt).getTime() -
              new Date(a.savedAt).getTime(),
          );

        resolve(drafts);
      };

      request.onerror = () =>
        reject(request.error ?? new Error("Could not load saved product drafts."));
    });
  } finally {
    database.close();
  }
}

export async function saveProductDraft<TForm>(
  draft: ProductDraftRecord<TForm>,
): Promise<void> {
  const database = await openProductDraftDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");

      transaction.objectStore(STORE_NAME).put(draft);

      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not save the local draft."));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Local draft saving was cancelled."));
    });
  } finally {
    database.close();
  }
}

export async function deleteProductDraft(key: string): Promise<void> {
  const database = await openProductDraftDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");

      transaction.objectStore(STORE_NAME).delete(key);

      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not delete the local draft."));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Local draft deletion was cancelled."));
    });
  } finally {
    database.close();
  }
}
