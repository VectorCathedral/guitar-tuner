export type GuitarNotes = {
  label: string;
  name: string;
  number: number;
  freq: number;
};

export const NOTES: GuitarNotes[] = [
  { label: "A", name: "A1", number: 1, freq: 55.0 },
  { label: "A#", name: "A#1", number: 2, freq: 58.27 },
  { label: "B", name: "B1", number: 3, freq: 61.74 },
  { label: "C", name: "C2", number: 4, freq: 65.41 },
  { label: "C#", name: "C#2", number: 5, freq: 69.3 },
  { label: "D", name: "D2", number: 6, freq: 73.42 },
  { label: "D#", name: "D#2", number: 7, freq: 77.78 },
  { label: "E", name: "E2", number: 8, freq: 82.41 },
  { label: "F", name: "F2", number: 9, freq: 87.31 },
  { label: "F#", name: "F#2", number: 10, freq: 92.5 },
  { label: "G", name: "G2", number: 11, freq: 98.0 },
  { label: "G#", name: "G#2", number: 12, freq: 103.83 },
  { label: "A", name: "A2", number: 13, freq: 110.0 },
  { label: "A#", name: "A#2", number: 14, freq: 116.54 },
  { label: "B", name: "B2", number: 15, freq: 123.47 },
  { label: "C", name: "C3", number: 16, freq: 130.81 },
  { label: "C#", name: "C#3", number: 17, freq: 138.59 },
  { label: "D", name: "D3", number: 18, freq: 146.83 },
  { label: "D#", name: "D#3", number: 19, freq: 155.56 },
  { label: "E", name: "E3", number: 20, freq: 164.81 },
  { label: "F", name: "F3", number: 21, freq: 174.61 },
  { label: "F#", name: "F#3", number: 22, freq: 185.0 },
  { label: "G", name: "G3", number: 23, freq: 196.0 },
  { label: "G#", name: "G#3", number: 24, freq: 207.65 },
  { label: "A", name: "A3", number: 25, freq: 220.0 },
  { label: "A#", name: "A#3", number: 26, freq: 233.08 },
  { label: "B", name: "B3", number: 27, freq: 246.94 },
  { label: "C", name: "C4", number: 28, freq: 261.63 },
  { label: "C#", name: "C#4", number: 29, freq: 277.18 },
  { label: "D", name: "D4", number: 30, freq: 293.66 },
  { label: "D#", name: "D#4", number: 31, freq: 311.13 },
  { label: "E", name: "E4", number: 32, freq: 329.63 },
  { label: "F", name: "F4", number: 33, freq: 349.23 },
  { label: "F#", name: "F#4", number: 34, freq: 369.99 },
  { label: "G", name: "G4", number: 35, freq: 392.0 },
  { label: "G#", name: "G#4", number: 36, freq: 415.3 },
  { label: "A", name: "A4", number: 37, freq: 440.0 },
  { label: "A#", name: "A#4", number: 38, freq: 466.16 },
  { label: "B", name: "B4", number: 39, freq: 493.88 },
];
