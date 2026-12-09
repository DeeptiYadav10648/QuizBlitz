const clone = value => structuredClone(value);

function matchesValue(actual, expected) {
  if (expected instanceof RegExp) return expected.test(actual);
  if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
    if ('$exists' in expected) return (actual !== undefined) === expected.$exists;
    if ('$in' in expected) return expected.$in.some(value => matchesValue(actual, value));
    if ('$nin' in expected) return !expected.$nin.some(value => matchesValue(actual, value));
    if ('$gt' in expected) return actual > expected.$gt;
    if ('$gte' in expected) return actual >= expected.$gte;
    if ('$lt' in expected) return actual < expected.$lt;
    if ('$lte' in expected) return actual <= expected.$lte;
    if ('$ne' in expected) return actual !== expected.$ne;
  }
  return actual === expected;
}

function matches(document, filter = {}) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === '$or') return expected.some(part => matches(document, part));
    if (key === '$and') return expected.every(part => matches(document, part));
    return matchesValue(document[key], expected);
  });
}

function project(document, projection) {
  if (!projection) return clone(document);
  const keys = Object.keys(projection);
  if (keys.some(key => projection[key])) {
    const result = {};
    for (const key of keys) if (projection[key]) result[key] = clone(document[key]);
    return result;
  }
  const result = clone(document);
  for (const key of keys) if (!projection[key]) delete result[key];
  return result;
}

function applyUpdate(document, update) {
  const next = clone(document);
  if (update.$set) Object.assign(next, clone(update.$set));
  if (update.$inc) {
    for (const [key, value] of Object.entries(update.$inc)) next[key] = (next[key] ?? 0) + value;
  }
  return next;
}

function compare(left, right) {
  if (left === right) return 0;
  if (left === undefined || left === null) return 1;
  if (right === undefined || right === null) return -1;
  return left < right ? -1 : 1;
}

function sortDocuments(documents, spec) {
  if (!spec) return documents;
  const entries = Object.entries(spec);
  return [...documents].sort((left, right) => {
    for (const [key, direction] of entries) {
      const result = compare(left[key], right[key]);
      if (result) return result * direction;
    }
    return 0;
  });
}

function createCollection() {
  const documents = new Map();
  return {
    async insertOne(document) {
      if (documents.has(document._id)) {
        const error = new Error('Duplicate key');
        error.code = 11000;
        throw error;
      }
      documents.set(document._id, clone(document));
      return { acknowledged: true };
    },
    async findOne(filter = {}, options = {}) {
      for (const document of documents.values()) {
        if (matches(document, filter)) return project(document, options.projection);
      }
      return null;
    },
    find(filter = {}, options = {}) {
      const found = [...documents.values()].filter(document => matches(document, filter));
      let spec = null;
      let skip = 0;
      let take = Infinity;
      return {
        sort(value) { spec = value; return this; },
        skip(value) { skip = value; return this; },
        limit(value) { take = value; return this; },
        async toArray() {
          return sortDocuments(found, spec).slice(skip, skip + take)
            .map(document => project(document, options.projection));
        }
      };
    },
    aggregate([{ $match }, { $group }]) {
      const grouped = new Map();
      for (const document of documents.values()) {
        if (!matches(document, $match)) continue;
        const key = document[$group._id.slice(1)];
        const group = grouped.get(key) ?? { _id: key };
        for (const [field, accumulator] of Object.entries($group)) {
          if (field === '_id') continue;
          if ('$sum' in accumulator) group[field] = (group[field] ?? 0) + accumulator.$sum;
          if ('$max' in accumulator) {
            const value = document[accumulator.$max.slice(1)];
            if (group[field] === undefined || value > group[field]) group[field] = value;
          }
        }
        grouped.set(key, group);
      }
      return { async toArray() { return clone([...grouped.values()]); } };
    },
    async countDocuments(filter = {}) {
      return [...documents.values()].filter(document => matches(document, filter)).length;
    },
    async findOneAndUpdate(filter, update, options = {}) {
      for (const [id, document] of documents) {
        if (!matches(document, filter)) continue;
        const next = applyUpdate(document, update);
        documents.set(id, next);
        return project(options.returnDocument === 'after' ? next : document, options.projection);
      }
      return null;
    },
    async updateOne(filter, update) {
      for (const [id, document] of documents) {
        if (!matches(document, filter)) continue;
        documents.set(id, applyUpdate(document, update));
        return { matchedCount: 1, modifiedCount: 1 };
      }
      return { matchedCount: 0, modifiedCount: 0 };
    },
    async updateMany(filter, update) {
      let modifiedCount = 0;
      for (const [id, document] of documents) {
        if (!matches(document, filter)) continue;
        documents.set(id, applyUpdate(document, update));
        modifiedCount += 1;
      }
      return { matchedCount: modifiedCount, modifiedCount };
    },
    async deleteOne(filter) {
      for (const [id, document] of documents) {
        if (!matches(document, filter)) continue;
        documents.delete(id);
        return { deletedCount: 1 };
      }
      return { deletedCount: 0 };
    },
    async createIndex() { return 'index'; }
  };
}

export function createFakeDb() {
  const collections = new Map();
  return {
    collection(name) {
      if (!collections.has(name)) collections.set(name, createCollection());
      return collections.get(name);
    },
    async command() { return { ok: 1 }; },
    collections
  };
}
