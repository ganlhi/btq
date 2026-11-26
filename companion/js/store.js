// Persistence on the device (IndexedDB). Ships and games are stored one record each; the default rules
// are a single settings record.

const DATABASE = 'btq-companion';
const VERSION = 1;
const SHIPS = 'ships';
const GAMES = 'games';
const SETTINGS = 'settings';
const DEFAULT_RULES_KEY = 'defaultRules';

export function openStore(indexedDb) {
  const database = new Promise((resolve, reject) => {
    const request = indexedDb.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(SHIPS, { keyPath: 'id' });
      request.result.createObjectStore(GAMES, { keyPath: 'id' });
      request.result.createObjectStore(SETTINGS);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  const run = async (storeName, mode, operation) => {
    const transaction = (await database).transaction(storeName, mode);
    const request = operation(transaction.objectStore(storeName));
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
    });
  };
  const all = (storeName) => run(storeName, 'readonly', (store) => store.getAll());

  return {
    async load() {
      const [fleet, games, defaultRules] = await Promise.all([
        all(SHIPS), all(GAMES), run(SETTINGS, 'readonly', (store) => store.get(DEFAULT_RULES_KEY)),
      ]);
      return { fleet, games, defaultRules };
    },
    saveShip: (ship) => run(SHIPS, 'readwrite', (store) => store.put(ship)),
    deleteShip: (id) => run(SHIPS, 'readwrite', (store) => store.delete(id)),
    saveGame: (game) => run(GAMES, 'readwrite', (store) => store.put(game)),
    deleteGame: (id) => run(GAMES, 'readwrite', (store) => store.delete(id)),
    saveDefaultRules: (selection) => run(SETTINGS, 'readwrite', (store) => store.put(selection, DEFAULT_RULES_KEY)),
  };
}
