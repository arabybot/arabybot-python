// For bundlers. In a plain page load tesseract.js, arabic-digits.js and arabic-ocr.js with script tags and use window.ArabicOcr.
import Tesseract from 'tesseract.js';
import './arabic-digits.js';
import './arabic-ocr.js';

globalThis.Tesseract ??= Tesseract;
export const { read, prepare, repair, isNumber, close } = globalThis.ArabicOcr;
export default globalThis.ArabicOcr;
