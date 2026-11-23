/**
 * Test-only access to the API's example responses. Node's `fs` is reached
 * through Jest rather than imported, so the app needs no Node type definitions;
 * this declares the four calls the tests make.
 */
type Fs = {
  readdirSync(p: string): string[];
  readFileSync(p: string, encoding: 'utf8'): string;
  existsSync(p: string): boolean;
};
const fs: Fs = jest.requireActual('fs');

declare const __dirname: string;

export const EXAMPLES_DIR = `${__dirname}/examples`;
/** Where the API repo keeps them, when it sits beside this one. */
export const API_EXAMPLES_DIR = `${__dirname}/../../../../workouter-api/docs/examples`;

export const listExamples = (dir = EXAMPLES_DIR) => fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort();
export const readText = (file: string) => fs.readFileSync(file, 'utf8');
export const example = (name: string): unknown => JSON.parse(readText(`${EXAMPLES_DIR}/${name}`));
export const exists = (p: string) => fs.existsSync(p);
