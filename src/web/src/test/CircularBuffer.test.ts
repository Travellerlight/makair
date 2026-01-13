import { describe, it, expect, beforeEach } from 'vitest';
import { CircularBuffer } from '../utils/CircularBuffer';

describe('CircularBuffer', () => {
  let buffer: CircularBuffer<number>;

  beforeEach(() => {
    buffer = new CircularBuffer<number>(5);
  });

  describe('constructor', () => {
    it('should create a buffer with specified capacity', () => {
      expect(buffer.maxCapacity).toBe(5);
      expect(buffer.length).toBe(0);
      expect(buffer.isEmpty).toBe(true);
    });

    it('should throw error for non-positive capacity', () => {
      expect(() => new CircularBuffer<number>(0)).toThrow();
      expect(() => new CircularBuffer<number>(-1)).toThrow();
    });
  });

  describe('push', () => {
    it('should add items to the buffer', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);

      expect(buffer.length).toBe(3);
      expect(buffer.toArray()).toEqual([1, 2, 3]);
    });

    it('should overwrite oldest items when full', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);
      buffer.push(4);
      buffer.push(5);
      buffer.push(6); // Overwrites 1
      buffer.push(7); // Overwrites 2

      expect(buffer.length).toBe(5);
      expect(buffer.toArray()).toEqual([3, 4, 5, 6, 7]);
    });

    it('should maintain isFull state correctly', () => {
      for (let i = 0; i < 5; i++) {
        expect(buffer.isFull).toBe(false);
        buffer.push(i);
      }
      expect(buffer.isFull).toBe(true);
    });
  });

  describe('pushMany', () => {
    it('should add multiple items at once', () => {
      buffer.pushMany([1, 2, 3]);
      expect(buffer.toArray()).toEqual([1, 2, 3]);
    });
  });

  describe('get', () => {
    it('should return item at index (0 = oldest)', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);

      expect(buffer.get(0)).toBe(1);
      expect(buffer.get(1)).toBe(2);
      expect(buffer.get(2)).toBe(3);
    });

    it('should return undefined for out of bounds index', () => {
      buffer.push(1);
      expect(buffer.get(-1)).toBeUndefined();
      expect(buffer.get(1)).toBeUndefined();
    });

    it('should work correctly after wraparound', () => {
      for (let i = 1; i <= 7; i++) {
        buffer.push(i);
      }
      expect(buffer.get(0)).toBe(3);
      expect(buffer.get(4)).toBe(7);
    });
  });

  describe('peek', () => {
    it('should return the newest item', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);

      expect(buffer.peek()).toBe(3);
    });

    it('should return undefined for empty buffer', () => {
      expect(buffer.peek()).toBeUndefined();
    });
  });

  describe('peekFirst', () => {
    it('should return the oldest item', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);

      expect(buffer.peekFirst()).toBe(1);
    });

    it('should return undefined for empty buffer', () => {
      expect(buffer.peekFirst()).toBeUndefined();
    });
  });

  describe('shift', () => {
    it('should remove and return the oldest item', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);

      expect(buffer.shift()).toBe(1);
      expect(buffer.length).toBe(2);
      expect(buffer.toArray()).toEqual([2, 3]);
    });

    it('should return undefined for empty buffer', () => {
      expect(buffer.shift()).toBeUndefined();
    });
  });

  describe('getLast', () => {
    it('should return the last N items', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);
      buffer.push(4);
      buffer.push(5);

      expect(buffer.getLast(3)).toEqual([3, 4, 5]);
      expect(buffer.getLast(1)).toEqual([5]);
    });

    it('should return all items if N > length', () => {
      buffer.push(1);
      buffer.push(2);

      expect(buffer.getLast(5)).toEqual([1, 2]);
    });
  });

  describe('clear', () => {
    it('should remove all items', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);

      buffer.clear();

      expect(buffer.length).toBe(0);
      expect(buffer.isEmpty).toBe(true);
      expect(buffer.toArray()).toEqual([]);
    });
  });

  describe('iterator', () => {
    it('should iterate over items in order (oldest to newest)', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);

      const items: number[] = [];
      for (const item of buffer) {
        items.push(item);
      }

      expect(items).toEqual([1, 2, 3]);
    });
  });

  describe('map', () => {
    it('should transform items', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);

      const result = buffer.map((x) => x * 2);
      expect(result).toEqual([2, 4, 6]);
    });
  });

  describe('filter', () => {
    it('should filter items', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);
      buffer.push(4);

      const result = buffer.filter((x) => x % 2 === 0);
      expect(result).toEqual([2, 4]);
    });
  });

  describe('find', () => {
    it('should find first matching item', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);

      expect(buffer.find((x) => x > 1)).toBe(2);
      expect(buffer.find((x) => x > 10)).toBeUndefined();
    });
  });

  describe('reduce', () => {
    it('should reduce items to a single value', () => {
      buffer.push(1);
      buffer.push(2);
      buffer.push(3);

      const sum = buffer.reduce((acc, x) => acc + x, 0);
      expect(sum).toBe(6);
    });
  });
});
