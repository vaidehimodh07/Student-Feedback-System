export const withMinimumDelay = async (promise, minimumDelay = 1000) => {
  const [result] = await Promise.all([
    promise,
    new Promise((resolve) => setTimeout(resolve, minimumDelay))
  ]);

  return result;
};
