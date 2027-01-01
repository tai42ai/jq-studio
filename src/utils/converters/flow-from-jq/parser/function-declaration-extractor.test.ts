/**
 * @fileoverview Tests for function declaration extractor.
 */

import { assert, describe, expect, it } from 'vitest';

import { extractFunctionDeclarations } from './function-declaration-extractor';

describe('extractFunctionDeclarations', () => {
  it('should extract a single function declaration with params', () => {
    const result = extractFunctionDeclarations('def double(f): f * 2;\n\n. | map(double(.))');
    expect(result.declarations).toHaveLength(1);
    const declaration = result.declarations[0];
    assert.isDefined(declaration);
    expect(declaration.name).toBe('double');
    expect(declaration.params).toEqual(['f']);
    expect(declaration.body).toBe('f * 2');
    expect(result.mainExpression).toBe('. | map(double(.))');
  });

  it('should extract a parameterless function declaration', () => {
    const result = extractFunctionDeclarations('def id: .;\n\n. | id');
    expect(result.declarations).toHaveLength(1);
    const declaration = result.declarations[0];
    assert.isDefined(declaration);
    expect(declaration.name).toBe('id');
    expect(declaration.params).toEqual([]);
    expect(declaration.body).toBe('.');
    expect(result.mainExpression).toBe('. | id');
  });

  it('should extract multiple function declarations', () => {
    const result = extractFunctionDeclarations('def a: 1;\n\ndef b(x): x + 1;\n\n.');
    expect(result.declarations).toHaveLength(2);
    const first = result.declarations[0];
    assert.isDefined(first);
    expect(first.name).toBe('a');
    expect(first.params).toEqual([]);
    expect(first.body).toBe('1');
    const second = result.declarations[1];
    assert.isDefined(second);
    expect(second.name).toBe('b');
    expect(second.params).toEqual(['x']);
    expect(second.body).toBe('x + 1');
    expect(result.mainExpression).toBe('.');
  });

  it('should handle nested parens in body', () => {
    const result = extractFunctionDeclarations('def f(x): (x + 1) * 2;\n\n.');
    const declaration = result.declarations[0];
    assert.isDefined(declaration);
    expect(declaration.body).toBe('(x + 1) * 2');
  });

  it('should handle nested brackets in body', () => {
    const result = extractFunctionDeclarations('def f: [1, 2, 3];\n\n.');
    const declaration = result.declarations[0];
    assert.isDefined(declaration);
    expect(declaration.body).toBe('[1, 2, 3]');
  });

  it('should handle nested braces in body', () => {
    const result = extractFunctionDeclarations('def f: {"a": 1};\n\n.');
    const declaration = result.declarations[0];
    assert.isDefined(declaration);
    expect(declaration.body).toBe('{"a": 1}');
  });

  it('should handle string literals with semicolons in body', () => {
    const result = extractFunctionDeclarations('def f: "hello;world";\n\n.');
    const declaration = result.declarations[0];
    assert.isDefined(declaration);
    expect(declaration.body).toBe('"hello;world"');
  });

  it('should return no declarations for a plain expression', () => {
    const result = extractFunctionDeclarations('. | keys | sort');
    expect(result.declarations).toHaveLength(0);
    expect(result.mainExpression).toBe('. | keys | sort');
  });

  it('should handle multiple params separated by semicolons', () => {
    const result = extractFunctionDeclarations('def f(a; b; c): a + b + c;\n\n.');
    const declaration = result.declarations[0];
    assert.isDefined(declaration);
    expect(declaration.params).toEqual(['a', 'b', 'c']);
  });

  it('should default to identity when no main expression remains', () => {
    const result = extractFunctionDeclarations('def f: 1;');
    expect(result.declarations).toHaveLength(1);
    expect(result.mainExpression).toBe('.');
  });

  it('should handle function body with conditionals', () => {
    const result = extractFunctionDeclarations('def f(x): if x > 0 then x else 0 end;\n\n.');
    const declaration = result.declarations[0];
    assert.isDefined(declaration);
    expect(declaration.body).toBe('if x > 0 then x else 0 end');
  });

  it('should handle function body with function calls containing semicolons', () => {
    const result = extractFunctionDeclarations('def f(x): range(0; x);\n\n.');
    const declaration = result.declarations[0];
    assert.isDefined(declaration);
    expect(declaration.body).toBe('range(0; x)');
  });
});
