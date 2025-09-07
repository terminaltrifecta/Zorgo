// Store utilities to avoid circular dependencies
let storeRef: any = null;

export const setStoreRef = (store: any) => {
  storeRef = store;
};

export const getStoreState = () => {
  if (!storeRef) {
    throw new Error("Store reference not set");
  }
  return storeRef.getState();
};
