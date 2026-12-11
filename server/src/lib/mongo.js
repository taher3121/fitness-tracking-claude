/** True for a MongoDB unique-index violation (E11000 duplicate key). */
export const isDuplicateKey = (err) => err?.code === 11000;
