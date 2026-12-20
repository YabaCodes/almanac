// A device preference. Changing layouts never changes the database or sync account.
export const demo = import.meta.env.MODE === 'showcase';
export const modern =
  demo ||
  (() => {
    try {
      return localStorage.getItem('almanac-layout') !== 'classic';
    } catch {
      return true;
    }
  })();
