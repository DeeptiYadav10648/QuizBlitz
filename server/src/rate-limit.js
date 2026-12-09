export function mongoRateLimitStore(collection, scope) {
  let windowMs;
  const keyFor = (key, start) => scope + ':' + start + ':' + key;
  const windowStart = () => Math.floor(Date.now() / windowMs) * windowMs;
  return {
    init(options) { windowMs = options.windowMs; },
    async increment(key) {
      const start = windowStart();
      const filter = { _id: keyFor(key, start) };
      const resetTime = new Date(start + windowMs);
      const update = { $inc: { totalHits: 1 }, $setOnInsert: { resetTime } };
      let record;
      try {
        record = await collection.findOneAndUpdate(filter, update, { upsert: true, returnDocument: 'after' });
      } catch (error) {
        if (error.code !== 11000) throw error;
        record = await collection.findOneAndUpdate(filter, update, { returnDocument: 'after' });
      }
      return { totalHits: record.totalHits, resetTime };
    },
    async decrement(key) {
      await collection.updateOne({ _id: keyFor(key, windowStart()), totalHits: { $gt: 0 } },
        { $inc: { totalHits: -1 } });
    },
    async resetKey(key) { await collection.deleteOne({ _id: keyFor(key, windowStart()) }); }
  };
}
