// The live photo that matched at the identity step; the interview's face checks compare
// against it. Held in memory only, never written to disk.
let photo: Uint8Array | null = null;

export const setReferencePhoto = (jpeg: Uint8Array | null): void => {
  photo = jpeg;
};

export const getReferencePhoto = (): Uint8Array | null => photo;
