// Names typed in one case ("shivaji", "SHIVAJI") get a capital; mixed case is the candidate's own.
export const firstNameOf = (name: string): string | null => {
  const first = name.trim().split(/\s+/)[0];
  if (!first) return null;
  const oneCase = first === first.toLocaleLowerCase() || first === first.toLocaleUpperCase();
  if (!oneCase) return first;
  return first
    .toLocaleLowerCase()
    .replace(
      /(^|[-'’])(\p{L})/gu,
      (_match, mark: string, letter: string) => mark + letter.toLocaleUpperCase(),
    );
};
