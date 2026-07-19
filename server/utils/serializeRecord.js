const toLegacyShape = (record, options = {}) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
        return record;
    }

    const {
        removeFields = [],
        includeLegacyId = true
    } = options;

    const serialized = { ...record };

    if (includeLegacyId && serialized.id && !serialized._id) {
        serialized._id = serialized.id;
    }

    if (serialized.created_at && !serialized.createdAt) {
        serialized.createdAt = serialized.created_at;
    }

    if (serialized.updated_at && !serialized.updatedAt) {
        serialized.updatedAt = serialized.updated_at;
    }

    for (const field of removeFields) {
        delete serialized[field];
    }

    return serialized;
};

const serializeRecord = (data, options = {}) => {
    if (Array.isArray(data)) {
        return data.map((item) => toLegacyShape(item, options));
    }

    return toLegacyShape(data, options);
};

export { serializeRecord };
