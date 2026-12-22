// Facts counted from the store's catalogue. Every number here is a count of what was read.

export function storeInsights(store) {
  const p = store.products;
  const types = new Map();
  for (const x of p) if (x.type) types.set(x.type, (types.get(x.type) || 0) + 1);
  const prices = p.map((x) => x.price).filter((n) => n > 0).sort((a, b) => a - b);
  const median = prices.length ? prices[Math.floor(prices.length / 2)] : null;
  return {
    name: store.name,
    platform: store.platform,
    searchApp: store.searchApp,
    products: store.productCount,
    countIsMinimum: store.countIsMinimum,
    topTypes: [...types.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count })),
    typeCount: types.size,
    vendors: new Set(p.map((x) => x.vendor).filter(Boolean)).size,
    price: prices.length ? { min: prices[0], median, max: prices.at(-1) } : null,
    onSale: p.filter((x) => x.onSale).length,
    outOfStock: p.filter((x) => !x.inStock).length,
    noImage: p.filter((x) => !x.image).length,
    thinText: p.filter((x) => x.text.length < 40).length,
    sample: p.filter((x) => x.image).slice(0, 6).map((x) => ({ id: x.id, title: x.title, image: x.image })),
  };
}
