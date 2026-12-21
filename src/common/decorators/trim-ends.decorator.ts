import { Transform } from 'class-transformer';

/** Trims leading/trailing whitespace only, keeping line breaks inside the text. */
export function TrimEnds() {
  return Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}
