/**
 * @fileoverview General utility functions for JQ to Flow converter.
 */

import { functionCategories } from '../../function-catalog';
import { type ConversionContext } from './types';

/**
 * Initializes the built-in function registry in the conversion context.
 *
 * @param context - Conversion context to initialize
 */
export function initializeBuiltInFunctions(context: ConversionContext): void {
  for (const category of functionCategories) {
    for (const func of category.functions) {
      context.builtInFunctions.set(func.name, func);
    }
  }
}
