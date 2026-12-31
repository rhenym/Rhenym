/** What the chat asks the wallet to do. The request can come before the window for it has been mounted, so it waits here. */
const makeRequest = (event: string) => {
  let pending = false;
  return {
    ask: () => {
      pending = true;
      window.dispatchEvent(new Event(event));
    },
    /** Calls back for a request that waits already, and for every later one. Returns the way to stop. */
    listen: (act: () => void) => {
      const take = () => {
        if (!pending) return;
        pending = false;
        act();
      };
      take();
      window.addEventListener(event, take);
      return () => window.removeEventListener(event, take);
    },
  };
};

/** The person pressed the account button in the chat. */
export const accountsRequest = makeRequest('rhenym-accounts');

/** The chat has erased its part of a profile that is being deleted, the wallet's part is next. */
export const erasedRequest = makeRequest('rhenym-erased');
